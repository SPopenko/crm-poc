/** Value pools that make the generated recruiting data look like a real agency's */

export const SKILLS = [
  "React",
  "TypeScript",
  "Node.js",
  "Python",
  "Go",
  "Java",
  "Kotlin",
  "Swift",
  "AWS",
  "GCP",
  "Kubernetes",
  "Terraform",
  "PostgreSQL",
  "GraphQL",
  "Machine Learning",
  "Data Engineering",
  "Product Management",
  "UX Design",
  "Figma",
  "Sales",
  "Finance",
  "Leadership",
  "Agile",
  "Security",
];

export const LOCATIONS = [
  "London, UK",
  "Manchester, UK",
  "Berlin, Germany",
  "Paris, France",
  "Amsterdam, Netherlands",
  "Lisbon, Portugal",
  "Madrid, Spain",
  "New York, USA",
  "Austin, USA",
  "Remote",
];

export const JOB_TITLES: Array<{ title: string; skills: string[] }> = [
  { title: "Senior Frontend Engineer", skills: ["React", "TypeScript"] },
  { title: "Backend Engineer", skills: ["Node.js", "PostgreSQL"] },
  { title: "Full-stack Developer", skills: ["React", "Node.js"] },
  { title: "Staff Platform Engineer", skills: ["Kubernetes", "Terraform"] },
  { title: "DevOps Engineer", skills: ["AWS", "Terraform"] },
  { title: "Data Engineer", skills: ["Python", "Data Engineering"] },
  {
    title: "Machine Learning Engineer",
    skills: ["Python", "Machine Learning"],
  },
  { title: "iOS Developer", skills: ["Swift"] },
  { title: "Android Developer", skills: ["Kotlin"] },
  { title: "Go Engineer", skills: ["Go", "GCP"] },
  { title: "Security Engineer", skills: ["Security", "AWS"] },
  { title: "Product Manager", skills: ["Product Management", "Agile"] },
  { title: "Product Designer", skills: ["UX Design", "Figma"] },
  { title: "Engineering Manager", skills: ["Leadership", "Agile"] },
  { title: "VP of Engineering", skills: ["Leadership"] },
  { title: "Chief Technology Officer", skills: ["Leadership"] },
  { title: "Finance Director", skills: ["Finance", "Leadership"] },
  { title: "Head of Sales", skills: ["Sales", "Leadership"] },
];

export const CANDIDATE_TITLES = [
  "Software Engineer",
  "Senior Software Engineer",
  "Frontend Developer",
  "Backend Developer",
  "Full-stack Engineer",
  "Data Scientist",
  "Data Engineer",
  "DevOps Engineer",
  "Site Reliability Engineer",
  "Mobile Developer",
  "Engineering Manager",
  "Product Manager",
  "Product Designer",
  "Tech Lead",
  "Head of Engineering",
  "Finance Manager",
  "Sales Director",
];

export const HIRING_MANAGER_TITLES = [
  "CTO",
  "VP Engineering",
  "Head of Talent",
  "Engineering Manager",
  "Head of Product",
  "HR Business Partner",
  "Founder & CEO",
];

export const INTERVIEWERS = [
  "Trevor Kohler, VP Eng",
  "Amelia Hart, Engineering Manager",
  "Noah Patel, Staff Engineer",
  "Grace Kim, Head of Product",
  "Liam Novak, CTO",
];

export const OFFER_NOTES = [
  "Includes signing bonus",
  "Hybrid, 2 days in the office",
  "Equity package to be confirmed",
  "Counter-offer after first proposal",
];
