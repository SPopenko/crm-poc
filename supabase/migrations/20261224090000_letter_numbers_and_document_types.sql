-- A letter number is issued once
alter table public.recommendation_letters
    add constraint recommendation_letters_letter_number_key unique (letter_number);

-- The public form wrote a lowercase value the edit form does not offer
update public.contacts set document_type = 'Passport' where document_type = 'passport';
