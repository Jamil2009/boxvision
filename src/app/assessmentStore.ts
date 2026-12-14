import { addAssessment, parseAssessments, type Assessment } from '../core/assessment';

const STORAGE_KEY = 'boxvision.tests.v1';

export function loadAssessments(): Assessment[] {
  try {
    return parseAssessments(localStorage.getItem(STORAGE_KEY));
  } catch {
    return [];
  }
}

function save(list: Assessment[]): Assessment[] {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Quota or private mode: results last for this visit only.
  }
  return list;
}

export const saveAssessment = (a: Assessment): Assessment[] =>
  save(addAssessment(loadAssessments(), a));

export const deleteAssessment = (id: string): Assessment[] =>
  save(loadAssessments().filter((a) => a.id !== id));
