/**
 * Strings of the public application form (story #78). The form is opened by
 * candidates who have no CRM account, so it has its own catalogs, separate from
 * the CRM UI languages (UA and EN). Answers are stored under language-neutral
 * keys; the language is only stamped on the record.
 */

export const APPLY_LANGUAGES = ["uk", "en", "es", "pt"] as const;
export type ApplyLanguage = (typeof APPLY_LANGUAGES)[number];

export const APPLY_LANGUAGE_LABELS: Record<ApplyLanguage, string> = {
  uk: "UK",
  en: "EN",
  es: "ES",
  pt: "PT",
};

export interface ApplyMessages {
  title: string;
  intro: string;
  name: string;
  dob: string;
  phone: string;
  citizenship: string;
  ukraine: string;
  otherCountry: string;
  country: string;
  chooseCountry: string;
  documentUa: string;
  documentForeign: string;
  email: string;
  role: string;
  experience: string;
  yes: string;
  no: string;
  consent: string;
  submit: string;
  submitting: string;
  doneTitle: string;
  doneReference: string;
  doneNext: string;
  required: string;
  invalid: string;
  consentRequired: string;
  vacancyMissing: string;
  tooMany: string;
  failed: string;
  language: string;
}

export const applyMessages: Record<ApplyLanguage, ApplyMessages> = {
  en: {
    title: "Application form",
    intro:
      "Takes about 5 minutes. A recruiter will contact you within 2 working days.",
    name: "Full name (as in your passport)",
    dob: "Date of birth",
    phone: "Phone (WhatsApp / Signal)",
    citizenship: "Citizenship",
    ukraine: "Ukraine",
    otherCountry: "Other country",
    country: "Country",
    chooseCountry: "Choose a country",
    documentUa: "Ukrainian passport or ID card number",
    documentForeign: "Passport number",
    email: "Email",
    role: "Preferred role",
    experience: "Relevant experience",
    yes: "Yes",
    no: "No",
    consent: "I agree to the processing of my personal data for recruitment.",
    submit: "Submit application",
    submitting: "Sending…",
    doneTitle: "Application received",
    doneReference: "Your reference number",
    doneNext:
      "A recruiter will contact you within 2 working days. Keep this number for any question.",
    required: "This field is required",
    invalid: "Please check this value",
    consentRequired: "Consent is required to apply",
    vacancyMissing:
      "This vacancy is not open for applications. Please go back to the website and pick another one.",
    tooMany: "Too many applications from this connection. Try again later.",
    failed: "Something went wrong. Please try again in a few minutes.",
    language: "Language",
  },
  es: {
    title: "Formulario de solicitud",
    intro:
      "Toma unos 5 minutos. Un reclutador se pondrá en contacto contigo en 2 días hábiles.",
    name: "Nombre completo (como en el pasaporte)",
    dob: "Fecha de nacimiento",
    phone: "Teléfono (WhatsApp / Signal)",
    citizenship: "Ciudadanía",
    ukraine: "Ucrania",
    otherCountry: "Otro país",
    country: "País",
    chooseCountry: "Elige un país",
    documentUa: "Número de pasaporte o tarjeta ID ucraniana",
    documentForeign: "Número de pasaporte",
    email: "Correo electrónico",
    role: "Puesto preferido",
    experience: "Experiencia relevante",
    yes: "Sí",
    no: "No",
    consent:
      "Acepto el tratamiento de mis datos personales para el reclutamiento.",
    submit: "Enviar solicitud",
    submitting: "Enviando…",
    doneTitle: "Solicitud recibida",
    doneReference: "Tu número de referencia",
    doneNext:
      "Un reclutador se pondrá en contacto contigo en 2 días hábiles. Guarda este número para cualquier consulta.",
    required: "Este campo es obligatorio",
    invalid: "Revisa este valor",
    consentRequired:
      "El consentimiento es obligatorio para enviar la solicitud",
    vacancyMissing:
      "Esta vacante no admite solicitudes. Vuelve al sitio web y elige otra.",
    tooMany: "Demasiadas solicitudes desde esta conexión. Inténtalo más tarde.",
    failed: "Algo salió mal. Inténtalo de nuevo en unos minutos.",
    language: "Idioma",
  },
  pt: {
    title: "Formulário de candidatura",
    intro:
      "Leva cerca de 5 minutos. Um recrutador entrará em contato em até 2 dias úteis.",
    name: "Nome completo (como no passaporte)",
    dob: "Data de nascimento",
    phone: "Telefone (WhatsApp / Signal)",
    citizenship: "Cidadania",
    ukraine: "Ucrânia",
    otherCountry: "Outro país",
    country: "País",
    chooseCountry: "Escolha um país",
    documentUa: "Número do passaporte ou cartão ID ucraniano",
    documentForeign: "Número do passaporte",
    email: "E-mail",
    role: "Função preferida",
    experience: "Experiência relevante",
    yes: "Sim",
    no: "Não",
    consent:
      "Concordo com o tratamento dos meus dados pessoais para o recrutamento.",
    submit: "Enviar candidatura",
    submitting: "Enviando…",
    doneTitle: "Candidatura recebida",
    doneReference: "Seu número de referência",
    doneNext:
      "Um recrutador entrará em contato em até 2 dias úteis. Guarde este número para qualquer dúvida.",
    required: "Este campo é obrigatório",
    invalid: "Verifique este valor",
    consentRequired: "O consentimento é obrigatório para se candidatar",
    vacancyMissing:
      "Esta vaga não aceita candidaturas. Volte ao site e escolha outra.",
    tooMany: "Muitas candidaturas desta conexão. Tente novamente mais tarde.",
    failed: "Algo deu errado. Tente novamente em alguns minutos.",
    language: "Idioma",
  },
  uk: {
    title: "Анкета кандидата",
    intro:
      "Займе близько 5 хвилин. Рекрутер зв’яжеться з вами протягом 2 робочих днів.",
    name: "Повне ім’я (як у паспорті)",
    dob: "Дата народження",
    phone: "Телефон (WhatsApp / Signal)",
    citizenship: "Громадянство",
    ukraine: "Україна",
    otherCountry: "Інша країна",
    country: "Країна",
    chooseCountry: "Оберіть країну",
    documentUa: "Номер паспорта або ID-картки",
    documentForeign: "Номер паспорта",
    email: "Ел. пошта",
    role: "Бажана посада",
    experience: "Відповідний досвід",
    yes: "Так",
    no: "Ні",
    consent: "Я погоджуюся на обробку моїх персональних даних для рекрутингу.",
    submit: "Надіслати анкету",
    submitting: "Надсилання…",
    doneTitle: "Анкету отримано",
    doneReference: "Ваш номер звернення",
    doneNext:
      "Рекрутер зв’яжеться з вами протягом 2 робочих днів. Збережіть цей номер.",
    required: "Це поле обов’язкове",
    invalid: "Перевірте це значення",
    consentRequired: "Для подання анкети потрібна згода",
    vacancyMissing:
      "Ця вакансія не приймає анкети. Поверніться на сайт і оберіть іншу.",
    tooMany: "Забагато анкет з цього підключення. Спробуйте пізніше.",
    failed: "Щось пішло не так. Спробуйте ще раз за кілька хвилин.",
    language: "Мова",
  },
};

/** First supported language of the browser, English when none matches */
export const detectApplyLanguage = (
  browserLanguages: readonly string[],
): ApplyLanguage => {
  for (const tag of browserLanguages) {
    const code = tag.slice(0, 2).toLowerCase();
    const match = APPLY_LANGUAGES.find((language) => language === code);
    if (match) return match;
  }
  return "en";
};
