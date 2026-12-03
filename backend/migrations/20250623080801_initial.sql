-- Add your stuff here

CREATE TABLE intakes (
    id           TEXT    PRIMARY KEY NOT NULL,
    current_step INTEGER NOT NULL DEFAULT 0,
    created_at   TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TEXT     -- NULL until the last step is submitted
);

CREATE TABLE answers (
    intake_id    TEXT NOT NULL REFERENCES intakes(id) ON DELETE CASCADE,
    question_key TEXT NOT NULL,
    value        TEXT NOT NULL,
    updated_at   TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (intake_id, question_key)    
);