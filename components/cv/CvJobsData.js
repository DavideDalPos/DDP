// Generated from the LaTeX CV by `npm run cv` (components/cv/cvData.json).
// Do not edit the jobs here: change them in Overleaf. Descriptions: cvExtras.js
import cv from './cvData.json'
import { jobDescriptions } from './cvExtras.js'

export const jobs = cv.jobs.map((j, i) => ({
  id: i + 1,
  ...j,
  description: jobDescriptions[`${j.title}|${j.start}`] || ''
}))
