import { parseProgress, type CourseProgress } from '../core/course';

const STORAGE_KEY = 'boxvision.course.v1';

export function loadCourse(): CourseProgress {
  try {
    return parseProgress(localStorage.getItem(STORAGE_KEY));
  } catch {
    return {};
  }
}

export function saveCourse(p: CourseProgress): CourseProgress {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    // Quota or private mode: progress lasts for this visit only.
  }
  return p;
}
