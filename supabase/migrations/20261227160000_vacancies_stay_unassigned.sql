-- A vacancy saved without a recruiter stays unassigned, so anyone can take it
drop trigger if exists set_vacancies_staff_id_trigger on public.vacancies;
