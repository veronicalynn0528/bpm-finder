-- Contact messages also carry the page path and the form payload as one JSON
-- document, so the owner's inbox tooling can read a submission in one field.
ALTER TABLE shipsite_contact_messages ADD COLUMN path TEXT;
ALTER TABLE shipsite_contact_messages ADD COLUMN payload TEXT;
