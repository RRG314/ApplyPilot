import { z } from "zod";

const optionalText = z.string().optional();
const idSchema = z.string().min(1);

export const profileSchema = z.object({
  firstName: z.string().default(""),
  middleName: optionalText,
  lastName: z.string().default(""),
  fullName: z.string().default(""),
  email: z.string().email().or(z.literal("")).default(""),
  phone: optionalText,
  address: z.object({
    line1: optionalText,
    line2: optionalText,
    city: optionalText,
    state: optionalText,
    postalCode: optionalText,
    country: optionalText
  }).default({}),
  links: z.object({
    linkedin: optionalText,
    portfolio: optionalText,
    github: optionalText,
    website: optionalText
  }).default({}),
  preferences: z.object({
    workAuthorization: optionalText,
    sponsorshipRequirement: optionalText,
    desiredSalary: optionalText,
    availabilityDate: optionalText,
    remotePreference: optionalText
  }).default({}),
  sensitive: z.object({
    veteranStatus: optionalText,
    disabilityStatus: optionalText,
    gender: optionalText,
    raceEthnicity: optionalText,
    pronouns: optionalText
  }).default({}),
  education: z.array(z.object({
    id: idSchema,
    school: z.string(),
    degree: optionalText,
    field: optionalText,
    startDate: optionalText,
    endDate: optionalText,
    notes: optionalText
  })).default([]),
  workExperience: z.array(z.object({
    id: idSchema,
    company: z.string(),
    title: z.string(),
    startDate: optionalText,
    endDate: optionalText,
    description: optionalText
  })).default([]),
  certifications: z.array(z.object({
    id: idSchema,
    name: z.string(),
    issuer: optionalText,
    date: optionalText,
    url: optionalText
  })).default([]),
  skills: z.array(z.string()).default([]),
  projects: z.array(z.object({
    id: idSchema,
    name: z.string(),
    url: optionalText,
    description: optionalText,
    technologies: z.array(z.string()).optional()
  })).default([]),
  references: z.array(z.object({
    id: idSchema,
    name: z.string(),
    relationship: optionalText,
    email: optionalText,
    phone: optionalText,
    notes: optionalText
  })).default([]),
  resumeFile: z.object({
    name: z.string(),
    type: optionalText,
    size: z.number().optional(),
    updatedAt: z.string()
  }).optional(),
  savedAnswers: z.array(z.object({
    id: idSchema,
    question: z.string(),
    answer: z.string(),
    tags: z.array(z.string()).optional()
  })).default([])
});

export const settingsSchema = z.object({
  allowSensitiveAutofill: z.boolean().default(false),
  allowReferenceAutofill: z.boolean().default(false),
  allowSalaryAutofill: z.boolean().default(false),
  allowLegalAutofill: z.boolean().default(false),
  autoSelectMediumRisk: z.boolean().default(false)
});
