import type { ClassesApiResponse, GradeGroup, SchoolClass } from '../shared/types';

export const GRADES_9_TO_12: SchoolClass[] = [
  { cls: 1, grade: 'ט', classNumber: 1, rawLabel: "ט' - 1", displayName: "ט' - 1", isCollege: false },
  { cls: 2, grade: 'ט', classNumber: 2, rawLabel: "ט' - 2", displayName: "ט' - 2", isCollege: false },
  { cls: 3, grade: 'ט', classNumber: 3, rawLabel: "ט' - 3", displayName: "ט' - 3", isCollege: false },
  { cls: 4, grade: 'ט', classNumber: 4, rawLabel: "ט' - 4", displayName: "ט' - 4", isCollege: false },
  { cls: 37, grade: 'ט', classNumber: 5, rawLabel: "ט' - 5", displayName: "ט' - 5", isCollege: false },
  { cls: 8, grade: 'י', classNumber: 1, rawLabel: "י' - 1", displayName: "י' - 1", isCollege: false },
  { cls: 9, grade: 'י', classNumber: 2, rawLabel: "י' - 2", displayName: "י' - 2", isCollege: false },
  { cls: 10, grade: 'י', classNumber: 3, rawLabel: "י' - 3", displayName: "י' - 3", isCollege: false },
  { cls: 11, grade: 'י', classNumber: 4, rawLabel: "י' - 4", displayName: "י' - 4", isCollege: false },
  { cls: 12, grade: 'י', classNumber: 5, rawLabel: "י' - 5", displayName: "י' - 5", isCollege: false },
  { cls: 39, grade: 'י', classNumber: 6, rawLabel: 'י - 6', displayName: "י' - 6", isCollege: false },
  { cls: 16, grade: 'יא', classNumber: 1, rawLabel: "יא'- 1", displayName: "יא' - 1", isCollege: false },
  { cls: 17, grade: 'יא', classNumber: 2, rawLabel: "יא'- 2", displayName: "יא' - 2", isCollege: false },
  { cls: 18, grade: 'יא', classNumber: 3, rawLabel: "יא'- 3", displayName: "יא' - 3", isCollege: false },
  { cls: 19, grade: 'יא', classNumber: 4, rawLabel: "יא'- 4", displayName: "יא' - 4", isCollege: false },
  { cls: 20, grade: 'יא', classNumber: 5, rawLabel: "יא'- 5", displayName: "יא' - 5", isCollege: false },
  { cls: 44, grade: 'יא', classNumber: 6, rawLabel: 'יא- 6', displayName: "יא' - 6", isCollege: false },
  { cls: 23, grade: 'יב', classNumber: 1, rawLabel: "יב'- 1", displayName: "יב' - 1", isCollege: false },
  { cls: 24, grade: 'יב', classNumber: 2, rawLabel: "יב'- 2", displayName: "יב' - 2", isCollege: false },
  { cls: 25, grade: 'יב', classNumber: 3, rawLabel: "יב'- 3", displayName: "יב' - 3", isCollege: false },
  { cls: 26, grade: 'יב', classNumber: 4, rawLabel: "יב'- 4", displayName: "יב' - 4", isCollege: false },
  { cls: 27, grade: 'יב', classNumber: 5, rawLabel: "יב'- 5", displayName: "יב' - 5", isCollege: false },
  { cls: 45, grade: 'יב', classNumber: 6, rawLabel: "יב'- 6", displayName: "יב' - 6", isCollege: false },
];

export const COLLEGE_GRADES_13_TO_14: SchoolClass[] = [
  { cls: 29, grade: 'יג', classNumber: 1, rawLabel: "יג'- 1", displayName: "יג' - 1", isCollege: true },
  { cls: 30, grade: 'יג', classNumber: 2, rawLabel: "יג'- 2", displayName: "יג' - 2", isCollege: true },
  { cls: 31, grade: 'יג', classNumber: 3, rawLabel: "יג'- 3", displayName: "יג' - 3", isCollege: true },
  { cls: 32, grade: 'יג', classNumber: 4, rawLabel: "יג'- 4", displayName: "יג' - 4", isCollege: true },
  { cls: 34, grade: 'יד', classNumber: 1, rawLabel: "יד'- 1", displayName: "יד' - 1", isCollege: true },
  { cls: 35, grade: 'יד', classNumber: 2, rawLabel: "יד'- 2", displayName: "יד' - 2", isCollege: true },
  { cls: 36, grade: 'יד', classNumber: 3, rawLabel: "יד'- 3", displayName: "יד' - 3", isCollege: true },
];

export const ALL_CLASSES: SchoolClass[] = [
  ...GRADES_9_TO_12,
  ...COLLEGE_GRADES_13_TO_14,
];

export const CLASSES_RESPONSE: ClassesApiResponse = {
  grades9To12: GRADES_9_TO_12,
  collegeGrades13To14: COLLEGE_GRADES_13_TO_14,
  all: ALL_CLASSES,
};

export function findClassById(cls: number): SchoolClass | undefined {
  return ALL_CLASSES.find((c) => c.cls === cls);
}

export function normalizeClassLabel(rawLabel: string): {
  grade: GradeGroup;
  classNumber: number;
  displayName: string;
  isCollege: boolean;
} | null {
  const match = rawLabel.trim().match(/^(ט|יב|יא|יג|יד|י)['״׳]?\s*-\s*(\d+)$/);
  if (!match) return null;
  const grade = match[1] as GradeGroup;
  const classNumber = Number.parseInt(match[2], 10);
  const isCollege = grade === 'יג' || grade === 'יד';
  return {
    grade,
    classNumber,
    displayName: `${grade}' - ${classNumber}`,
    isCollege,
  };
}
