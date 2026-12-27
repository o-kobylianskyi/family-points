-- Keep the database constraint aligned with AssignmentPolicy.
ALTER TABLE task_definitions
    DROP CONSTRAINT task_definitions_assignment_policy_check;

ALTER TABLE task_definitions
    ADD CONSTRAINT task_definitions_assignment_policy_check
    CHECK (assignment_policy IN (
        'SINGLE_MEMBER',
        'GROUP_SHARED',
        'OPEN_GROUP',
        'OPEN_WORKSPACE',
        'PREFERRED_MEMBER',
        'PARTICIPANTS'
    ));
