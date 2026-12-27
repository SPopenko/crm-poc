/** Value pools for the generated demo data: all invented and field-neutral */

export const SKILLS = [
  "Driving",
  "First aid",
  "Electrical work",
  "Vehicle repair",
  "Logistics",
  "Networking",
  "IT support",
  "Teaching",
  "Accounting",
  "Personnel records",
  "Welding",
  "Cooking",
  "Construction",
  "Plumbing",
  "Warehouse management",
  "Data entry",
  "Project planning",
  "Translation",
  "English",
  "Team leadership",
];

/** Keys are the unit regions; a generated unit sits in a city of its region */
export const CITIES_BY_REGION = {
  Central: ["Kyiv", "Vinnytsia", "Cherkasy"],
  Northern: ["Chernihiv", "Sumy", "Zhytomyr"],
  Southern: ["Odesa", "Mykolaiv"],
  Eastern: ["Kharkiv", "Dnipro", "Poltava"],
  Western: ["Lviv", "Ternopil", "Lutsk"],
};

export const CITIES = Object.values(CITIES_BY_REGION).flat();

export const LOCATIONS = [...CITIES, "Remote"];

export const VACANCY_TITLES: Array<{ title: string; skills: string[] }> = [
  { title: "Driver", skills: ["Driving"] },
  { title: "Paramedic", skills: ["First aid", "Driving"] },
  { title: "Electrician", skills: ["Electrical work"] },
  { title: "IT support specialist", skills: ["IT support", "Networking"] },
  { title: "Network technician", skills: ["Networking", "Electrical work"] },
  {
    title: "Logistics coordinator",
    skills: ["Logistics", "Project planning"],
  },
  { title: "Mechanic", skills: ["Vehicle repair", "Welding"] },
  { title: "Instructor", skills: ["Teaching", "Team leadership"] },
  { title: "Accountant", skills: ["Accounting", "Data entry"] },
  { title: "Personnel officer", skills: ["Personnel records", "Data entry"] },
  { title: "Warehouse manager", skills: ["Warehouse management", "Logistics"] },
  { title: "Cook", skills: ["Cooking"] },
  { title: "Translator", skills: ["Translation", "English"] },
];

export const CANDIDATE_TITLES = [
  "Driver",
  "Paramedic",
  "Electrician",
  "IT specialist",
  "Network technician",
  "Logistics specialist",
  "Mechanic",
  "Teacher",
  "Accountant",
  "Office administrator",
  "Warehouse supervisor",
  "Cook",
  "Translator",
  "Welder",
];

export const CURRENT_COMPANIES = [
  "Riverside Clinic",
  "Green Valley Logistics",
  "Blue Bridge Construction",
  "Sunrise Auto Service",
  "Lakeside School",
  "Maple Software",
  "Harbor Workshop",
  "Self-employed",
];

export const INTERVIEWERS = [
  "Olena Koval, Head of unit",
  "Andriy Melnyk, Deputy head",
  "Iryna Bondar, Personnel officer",
  "Taras Shevchuk, Recruitment liaison",
];

/** Unit types are values of the default `unitTypes` configuration list */
export const UNIT_KINDS = [
  { unit_type: "field-unit", label: "Field Unit" },
  { unit_type: "training-center", label: "Training Center" },
  { unit_type: "regional-office", label: "Regional Office" },
  { unit_type: "support-unit", label: "Support Unit" },
];

export const CONTACT_POINT_ROLES = [
  "Head of unit",
  "Deputy head",
  "Personnel officer",
  "Recruitment liaison",
];

export const POSITION_CODES = ["101", "102", "205", "310", "412", "518"];

export const WHO_CAN_APPLY = [
  "Ukrainian citizens",
  "Foreign citizens",
  "Ukrainian and foreign citizens",
];

export const CIVILIAN_JOBS = [
  "Driver",
  "Electrician",
  "Paramedic",
  "IT support",
  "Teacher",
  "Welder",
  "Accountant",
  "Mechanic",
];

export const DOCUMENT_TYPES = ["Passport", "National ID", "Residence permit"];

export const FOREIGN_CITIZENSHIPS = ["PL", "ES", "PT", "CO", "GB", "CA"];
