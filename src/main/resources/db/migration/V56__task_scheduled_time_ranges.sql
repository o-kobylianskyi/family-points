ALTER TABLE task_definitions
    ADD COLUMN scheduled_start_time TIME NOT NULL DEFAULT TIME '09:00',
    ADD COLUMN scheduled_end_time TIME NOT NULL DEFAULT TIME '10:00';

ALTER TABLE task_schedule_slots
    ADD COLUMN scheduled_end_time TIME;

UPDATE task_schedule_slots
SET scheduled_end_time = CASE WHEN scheduled_time >= TIME '23:00' THEN TIME '23:59'
                           ELSE (scheduled_time + INTERVAL '1 hour')::time END
WHERE scheduled_end_time IS NULL;

ALTER TABLE task_schedule_slots
    ALTER COLUMN scheduled_end_time SET NOT NULL;

UPDATE task_definitions
SET scheduled_start_time = CASE
        WHEN mandatory AND due_time IS NOT NULL
            THEN CASE WHEN due_time < TIME '01:00' THEN TIME '00:00'
                 ELSE (due_time - INTERVAL '1 hour')::time END
        ELSE COALESCE(due_time, TIME '09:00')
    END,
    scheduled_end_time = CASE
        WHEN mandatory AND due_time IS NOT NULL
            THEN CASE WHEN due_time = TIME '00:00' THEN TIME '01:00' ELSE due_time END
        ELSE CASE WHEN COALESCE(due_time, TIME '09:00') >= TIME '23:00' THEN TIME '23:59'
                  ELSE (COALESCE(due_time, TIME '09:00') + INTERVAL '1 hour')::time END
    END;

-- Existing instance due_time values are immutable deadline snapshots. Preserve them.
ALTER TABLE task_instances
    ADD COLUMN scheduled_start_time TIME DEFAULT TIME '09:00',
    ADD COLUMN scheduled_end_time TIME DEFAULT TIME '10:00';

UPDATE task_instances ti
SET scheduled_start_time = COALESCE(
        (SELECT s.scheduled_time
         FROM task_schedule_slots s
         WHERE s.task_definition_id = ti.task_definition_id
           AND s.slot_key = ti.slot_key),
        d.scheduled_start_time,
        TIME '09:00'),
    scheduled_end_time = COALESCE(
        (SELECT s.scheduled_end_time
         FROM task_schedule_slots s
         WHERE s.task_definition_id = ti.task_definition_id
           AND s.slot_key = ti.slot_key),
        d.scheduled_end_time,
        TIME '10:00')
FROM task_definitions d
WHERE d.id = ti.task_definition_id;

UPDATE task_instances
SET scheduled_start_time = COALESCE(scheduled_start_time, TIME '09:00'),
    scheduled_end_time = COALESCE(scheduled_end_time, TIME '10:00')
WHERE scheduled_start_time IS NULL OR scheduled_end_time IS NULL;

ALTER TABLE task_instances
    ALTER COLUMN scheduled_start_time SET NOT NULL,
    ALTER COLUMN scheduled_end_time SET NOT NULL;

-- Only mandatory tasks retain due_time as a deadline. Old optional due_time
-- values represented the scheduled time and have now been copied to the interval.
UPDATE task_definitions
SET due_time = NULL
WHERE mandatory = FALSE;
