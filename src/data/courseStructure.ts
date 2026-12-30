/** Course curriculum structure and semester course definitions for HBTU B.Tech and BBA */
// Centralized course structure mapping for the admin upload form
// Maps exactly to the existing website pages and structure

import { getCustomSubjectsForContext, getRenamedSubjectsMap, isSubjectDeleted } from '@/lib/customSubjects';

export interface SubjectInfo {
  name: string;
  fullName: string;
  /** 'notes' for regular subjects, 'pyqs' for Previous Year Questions, 'assignments' for assignments */
  type?: 'notes' | 'pyqs' | 'assignments';
}

export interface SemesterInfo {
  semester: string;
  semNumber: number;
  subjects: SubjectInfo[];
}

export interface BranchInfo {
  code: string;
  fullName: string;
  semesters: Record<string, SemesterInfo[]>; // year -> semesters
}

export interface CategoryInfo {
  id: string;
  label: string;
  icon: string; // lucide icon name
  hasYears: boolean;
  hasBranches: boolean;
  hasSemesters: boolean;
  gradient: string;
}

// ── All note categories on the site ─────────────────────────────
export const CATEGORIES: CategoryInfo[] = [
  { id: 'btech', label: 'B.Tech Notes', icon: 'GraduationCap', hasYears: true, hasBranches: true, hasSemesters: true, gradient: 'from-slate-800 to-slate-950 dark:from-slate-700 dark:to-slate-900' },
  { id: 'bba', label: 'BBA Notes', icon: 'Briefcase', hasYears: true, hasBranches: false, hasSemesters: true, gradient: 'from-blue-900 to-slate-950 dark:from-blue-950 dark:to-slate-900' },
  { id: 'mba', label: 'MBA Notes', icon: 'Briefcase', hasYears: true, hasBranches: false, hasSemesters: true, gradient: 'from-indigo-900 to-slate-950 dark:from-indigo-950 dark:to-slate-900' },
  { id: 'bsms', label: 'BS-MS Notes', icon: 'BookOpen', hasYears: true, hasBranches: false, hasSemesters: true, gradient: 'from-purple-900 to-slate-950 dark:from-purple-950 dark:to-slate-900' },
  { id: 'bpharma', label: 'B.Pharma Notes', icon: 'BookOpen', hasYears: true, hasBranches: false, hasSemesters: true, gradient: 'from-emerald-900 to-slate-950 dark:from-emerald-950 dark:to-slate-900' },
  { id: 'dsa', label: 'DSA Notes', icon: 'Database', hasYears: false, hasBranches: false, hasSemesters: false, gradient: 'from-zinc-800 to-slate-900 dark:from-zinc-700 dark:to-slate-800' },
  { id: 'coding', label: 'Coding Study Material', icon: 'Code', hasYears: false, hasBranches: false, hasSemesters: false, gradient: 'from-slate-800 to-zinc-900 dark:from-slate-700 dark:to-zinc-800' },
  { id: 'webdev', label: 'Web Development', icon: 'Globe', hasYears: false, hasBranches: false, hasSemesters: false, gradient: 'from-slate-850 to-slate-950 dark:from-slate-750 dark:to-slate-900' },
  { id: 'placement', label: 'Placement Guide', icon: 'Sparkles', hasYears: false, hasBranches: false, hasSemesters: false, gradient: 'from-amber-900 to-slate-950 dark:from-amber-950 dark:to-slate-900' },
];

// ── BTech Year → Semester mapping ────────────────────────────────
export const BTECH_YEARS = [
  { id: '1st', label: '1st Year', semesters: ['1st Semester', '2nd Semester', 'First Year (All Subjects)'] },
  { id: '2nd', label: '2nd Year', semesters: ['3rd Semester', '4th Semester'] },
  { id: '3rd', label: '3rd Year', semesters: ['5th Semester', '6th Semester'] },
  { id: '4th', label: '4th Year', semesters: ['7th Semester', '8th Semester'] },
];

// ── BBA Year → Semester mapping (HBTU 3-Year Degree) ──────────────
export const BBA_YEARS = [
  { id: '1st', label: '1st Year', semesters: ['1st Semester', '2nd Semester'] },
  { id: '2nd', label: '2nd Year', semesters: ['3rd Semester', '4th Semester'] },
  { id: '3rd', label: '3rd Year', semesters: ['5th Semester', '6th Semester'] },
];

// ── BS-MS Year → Semester mapping ────────────────────────────────
export const BSMS_YEARS = [
  { id: '1st', label: '1st Year', semesters: ['1st Semester', '2nd Semester', 'First Year (All Subjects)'] },
  { id: '2nd', label: '2nd Year', semesters: ['3rd Semester', '4th Semester'] },
  { id: '3rd', label: '3rd Year', semesters: ['5th Semester', '6th Semester'] },
  { id: '4th', label: '4th Year', semesters: ['7th Semester', '8th Semester'] },
  { id: '5th', label: '5th Year', semesters: ['9th Semester', '10th Semester'] },
];

// ── B.Pharma Year → Semester mapping ─────────────────────────────
export const BPHARMA_YEARS = [
  { id: '1st', label: '1st Year', semesters: ['1st Semester', '2nd Semester'] },
  { id: '2nd', label: '2nd Year', semesters: ['3rd Semester', '4th Semester'] },
  { id: '3rd', label: '3rd Year', semesters: ['5th Semester', '6th Semester'] },
  { id: '4th', label: '4th Year', semesters: ['7th Semester', '8th Semester'] },
];

// ── MBA Year → Semester mapping ──────────────────────────────────
export const MBA_YEARS = [
  { id: '1st', label: '1st Year', semesters: ['1st Semester', '2nd Semester'] },
  { id: '2nd', label: '2nd Year', semesters: ['3rd Semester', '4th Semester'] },
];

// ── Branch Categorization ──────────────────────────────────────────
export const ENGINEERING_BRANCH_CODES = ['CSE', 'IT', 'CSE-AIML', 'ET', 'EE', 'ME', 'CE'];
export const TECHNOLOGY_BRANCH_CODES = ['CHE', 'BE', 'LFT', 'PT', 'PL', 'FT', 'OT', 'BT'];

export const isEngineeringBranch = (code?: string): boolean => {
  if (!code) return false;
  return ENGINEERING_BRANCH_CODES.includes(code.toUpperCase().trim());
};

export const isTechnologyBranch = (code?: string): boolean => {
  if (!code) return false;
  return TECHNOLOGY_BRANCH_CODES.includes(code.toUpperCase().trim());
};

// ── Open Elective Subjects Lists ─────────────────────────────────
export interface OeSubjectItem {
  id: string;
  name: string;
  fullName: string;
}

export const OPEN_ELECTIVE_I_ENGG_SUBJECTS: OeSubjectItem[] = [
  { id: 'business-ethics', name: 'Business Ethics', fullName: 'Business Ethics & Corporate Governance' },
  { id: 'soft-skills', name: 'Soft Skills & PD', fullName: 'Soft Skills & Personality Development' },
  { id: 'critical-thinking', name: 'Critical & Logical Thinking', fullName: 'Critical & Logical Thinking' },
  { id: 'cybersecurity', name: 'Cybersecurity', fullName: 'Cybersecurity' },
  { id: 'solar-energy', name: 'Solar Energy', fullName: 'Solar Energy' },
  { id: 'env-ecology', name: 'Environment & Ecology', fullName: 'Environment & Ecology' },
  { id: 'discrete-maths', name: 'Discrete Maths', fullName: 'Discrete Mathematics' },
  { id: 'non-conventional-energy', name: 'Non-Conventional Energy', fullName: 'Non-Conventional Energy Resources' },
];

export const OPEN_ELECTIVE_I_TECH_SUBJECTS: OeSubjectItem[] = [
  { id: 'business-ethics', name: 'Business Ethics', fullName: 'Business Ethics & Corporate Governance' },
  { id: 'soft-skills', name: 'Soft Skills & PD', fullName: 'Soft Skills & Personality Development' },
  { id: 'critical-thinking', name: 'Critical & Logical Thinking', fullName: 'Critical & Logical Thinking' },
  { id: 'cybersecurity', name: 'Cybersecurity', fullName: 'Cybersecurity' },
  { id: 'tqm', name: 'Total Quality Management', fullName: 'Total Quality Management (TQM)' },
  { id: 'cyber-law', name: 'Cyber Law & IT Security', fullName: 'Cyber Law and Information Security' },
  { id: 'hvpe', name: 'Human Values & Ethics', fullName: 'Human Values & Professional Ethics (HVPE)' },
];

export const ALL_OPEN_ELECTIVE_I_SUBJECTS: OeSubjectItem[] = [
  { id: 'business-ethics', name: 'Business Ethics', fullName: 'Business Ethics & Corporate Governance' },
  { id: 'soft-skills', name: 'Soft Skills & PD', fullName: 'Soft Skills & Personality Development' },
  { id: 'critical-thinking', name: 'Critical & Logical Thinking', fullName: 'Critical & Logical Thinking' },
  { id: 'cybersecurity', name: 'Cybersecurity', fullName: 'Cybersecurity' },
  { id: 'solar-energy', name: 'Solar Energy', fullName: 'Solar Energy' },
  { id: 'env-ecology', name: 'Environment & Ecology', fullName: 'Environment & Ecology' },
  { id: 'discrete-maths', name: 'Discrete Maths', fullName: 'Discrete Mathematics' },
  { id: 'non-conventional-energy', name: 'Non-Conventional Energy', fullName: 'Non-Conventional Energy Resources' },
  { id: 'tqm', name: 'Total Quality Management', fullName: 'Total Quality Management (TQM)' },
  { id: 'cyber-law', name: 'Cyber Law & IT Security', fullName: 'Cyber Law and Information Security' },
  { id: 'hvpe', name: 'Human Values & Ethics', fullName: 'Human Values & Professional Ethics (HVPE)' },
];

export const OPEN_ELECTIVE_II_SUBJECTS: OeSubjectItem[] = [
  { id: 'obe401', name: 'Fundamentals of Enzyme Engineering (OBE401)', fullName: 'Biochemical Engineering — Fundamentals of Enzyme Engineering (OBE401)' },
  { id: 'och401', name: 'Energy Resources and Utilization (OCH401)', fullName: 'Chemical Engineering — Energy Resources and Utilization (OCH401)' },
  { id: 'oce401', name: 'Environmental Pollution and Management (OCE401)', fullName: 'Civil Engineering — Environmental Pollution and Management (OCE401)' },
  { id: 'ocs401', name: 'Artificial Intelligence (OCS401)', fullName: 'Computer Science & Engineering — Artificial Intelligence (OCS401)' },
  { id: 'oee401', name: 'Power Plant Engineering (OEE401)', fullName: 'Electrical Engineering — Power Plant Engineering (OEE401)' },
  { id: 'oet403', name: 'Communication Systems (OET403)', fullName: 'Electronics Engineering — Communication Systems (OET403)' },
  { id: 'oft401', name: 'Nutritional Aspects of Natural & Processed Foods (OFT401)', fullName: 'Food Technology — Nutritional Aspects of Natural & Processed Foods (OFT401)' },
  { id: 'olt401', name: 'Entrepreneurship for Leather Sector (OLT401)', fullName: 'Leather Technology — Entrepreneurship for Leather Sector (OLT401)' },
  { id: 'ome401', name: 'Composite Material (OME401)', fullName: 'Mechanical Engineering — Composite Material (OME401)' },
  { id: 'oot401', name: 'Technology of Soaps (OOT401)', fullName: 'Oil Technology — Technology of Soaps (OOT401)' },
  { id: 'opt401', name: 'Basics of Paint Manufacturing (OPT401)', fullName: 'Paint Technology — Basics of Paint Manufacturing (OPT401)' },
  { id: 'opl401', name: 'Basics of Polymer Processing (OPL401)', fullName: 'Plastic Technology — Basics of Polymer Processing (OPL401)' },
  { id: 'oma401', name: 'Operation Research (OMA401)', fullName: 'Mathematics — Operation Research (OMA401)' },
  { id: 'ohs401', name: 'Business Intelligence (OHS401)', fullName: 'Humanities & Social Sciences — Business Intelligence (OHS401)' },
  { id: 'ohs403', name: 'Human Resource Management (OHS403)', fullName: 'Humanities & Social Sciences — Human Resource Management (OHS403)' },
];

export const OPEN_ELECTIVE_III_SUBJECTS: OeSubjectItem[] = [
  { id: 'obe402', name: 'Bioresource Technology (OBE402)', fullName: 'Biochemical Engineering — Bioresource Technology (OBE402)' },
  { id: 'och402', name: 'Process Utilities (OCH402)', fullName: 'Chemical Engineering — Process Utilities (OCH402)' },
  { id: 'oce404', name: 'Introduction to Infrastructure Engineering (OCE404)', fullName: 'Civil Engineering — Introduction to Infrastructure Engineering (OCE404)' },
  { id: 'ocs492', name: 'Machine Learning (OCS492)', fullName: 'Computer Science & Engineering — Machine Learning (OCS492)' },
  { id: 'oee402', name: 'Industrial Measurements (OEE402)', fullName: 'Electrical Engineering — Industrial Measurements (OEE402)' },
  { id: 'oet406', name: 'Network Science (OET406)', fullName: 'Electronics Engineering — Network Science (OET406)' },
  { id: 'oft402', name: 'Fundamentals of Quality & Packaging of Foods (OFT402)', fullName: 'Food Technology — Fundamentals of Quality & Packaging of Foods (OFT402)' },
  { id: 'olt402', name: 'Leather Machinery (OLT402)', fullName: 'Leather Technology — Leather Machinery (OLT402)' },
  { id: 'ome402', name: 'Total Quality Management (OME402)', fullName: 'Mechanical Engineering — Total Quality Management (OME402)' },
  { id: 'ome404', name: '3-D Printing (OME404)', fullName: 'Mechanical Engineering — 3-D Printing (OME404)' },
  { id: 'oot402', name: 'Technology of Surface-Active Agents (OOT402)', fullName: 'Oil Technology — Technology of Surface-Active Agents (OOT402)' },
  { id: 'opt402', name: 'Testing of Raw Materials and Paints (OPT402)', fullName: 'Paint Technology — Testing of Raw Materials and Paints (OPT402)' },
  { id: 'opl402', name: 'Testing of Polymers (OPL402)', fullName: 'Plastic Technology — Testing of Polymers (OPL402)' },
  { id: 'oma402', name: 'Soft Computing (OMA402)', fullName: 'Mathematics — Soft Computing (OMA402)' },
  { id: 'ohs402', name: 'Business Intelligence (OHS402)', fullName: 'Humanities & Social Sciences — Business Intelligence (OHS402)' },
  { id: 'ohs404', name: 'Human Resource Management (OHS404)', fullName: 'Humanities & Social Sciences — Human Resource Management (OHS404)' },
];

export const BTECH_BRANCHES = [
  { code: 'CSE', fullName: 'Computer Science & Engineering' },
  { code: 'IT', fullName: 'Information Technology' },
  { code: 'CSE-AIML', fullName: 'Computer Science & Engineering (AI & ML)' },
  { code: 'ET', fullName: 'Electronics Technology' },
  { code: 'EE', fullName: 'Electrical Engineering' },
  { code: 'ME', fullName: 'Mechanical Engineering' },
  { code: 'CE', fullName: 'Civil Engineering' },
  { code: 'CHE', fullName: 'Chemical Engineering' },
  { code: 'BE', fullName: 'Biochemical Engineering' },
  { code: 'LFT', fullName: 'Leather & Fashion Technology' },
  { code: 'PT', fullName: 'Paint Technology' },
  { code: 'PL', fullName: 'Plastic Technology' },
  { code: 'FT', fullName: 'Food Technology' },
  { code: 'OT', fullName: 'Oil Technology' },
  { code: 'BT', fullName: 'Biotechnology' },
];

// ── Special sections that appear as subject-level cards ──────────
// PYQs and Assignments exist alongside regular subjects on each page
const SPECIAL_SECTIONS: SubjectInfo[] = [
  { name: 'Previous Year Questions', fullName: 'Previous Year Questions', type: 'pyqs' },
  { name: 'Assignments', fullName: 'Assignments - All Subjects', type: 'assignments' },
];

// ── Subject lists per branch per semester ─────────────────────────
// Key format: "{branch}-{semester}" e.g. "CSE-1st Semester"
// Special sections (PYQs, Assignments) are appended automatically

export const BTECH_FIRST_YEAR_SUBJECTS: SubjectInfo[] = [
  { name: 'Programming for Problem Solving (PPS)', fullName: 'Programming for Problem Solving (C Language & Problem Solving)' },
  { name: 'Python Programming', fullName: 'Python Programming (Core Language, Data Structures & Scripting)' },
  { name: 'Engineering Mathematics-I', fullName: 'Engineering Mathematics-I (DMA 101 / DMA 102)' },
  { name: 'Engineering Physics', fullName: 'Engineering Physics (Optics, Quantum, Electromagnetics)' },
  { name: 'Engineering Chemistry', fullName: 'Engineering Chemistry (Organic, Polymers, Electrochemistry)' },
  { name: 'Basic Electrical Engineering (BEE)', fullName: 'Basic Electrical Engineering (Circuits & Machines)' },
  { name: 'Engineering Graphics & Design', fullName: 'Engineering Graphics & Design (Projections, Sections, CAD)' },
  { name: 'Basic Engineering Mechanics (BEM)', fullName: 'Basic Engineering Mechanics (Statics, Dynamics, Friction)' },
  { name: 'Basic Electronics Engineering (BET / IET)', fullName: 'Basic Electronics Engineering / Introduction to Electronics Tech' },
  { name: 'Environmental and Ecological Sustainability (EES / Civil)', fullName: 'Environmental and Ecological Sustainability / Environmental Science & Civil Engineering Fundamentals' },
  { name: 'Digital Fabrication & Workshop Practices', fullName: 'Digital Fabrication & Workshop / Manufacturing Practices' },
  { name: 'Universal Human Values (UHV)', fullName: 'Universal Human Values (Understanding Harmony & Human Conduct)' },
  { name: 'English for Technical Writing / Communication Skills', fullName: 'English for Technical Writing & Communication Skills (PC)' },
  { name: 'Introduction to Food Technology (IFT)', fullName: 'Introduction to Food Technology / Food Preservation Basics' },
  { name: 'Introduction to Paint Technology (IPT)', fullName: 'Introduction to Paint & Surface Coating Technology' },
  { name: 'Introduction to Leather Technology (ILT)', fullName: 'Introduction to Leather & Footwear Technology' },
  { name: 'Introduction to Plastic & Polymer Tech', fullName: 'Introduction to Plastic Technology & Polymer Science' },
  { name: 'Introduction to Oils and Oleo Chemicals (DOT-101)', fullName: 'Introduction to Oils and Oleo Chemicals DOT - 101' },
  { name: 'Introduction to Biochemical Engineering (DBE-101)', fullName: 'DBE101 Introduction to Biochemical engineering' },
  { name: 'Introduction to Chemical Engineering (DCH-101)', fullName: 'Introduction to chemical engineering DCH 101' },
  { name: 'Introduction to Biotechnology (DBT-101)', fullName: 'Introduction to biotechnology DBT 101' },
  { name: 'Previous Year Questions (PYQs)', fullName: 'Previous Year Questions (PYQs) - All 1st Year', type: 'pyqs' },
  { name: 'Assignments - All Subjects', fullName: 'Assignments - All 1st Year Subjects', type: 'assignments' },
];

export const SUBJECTS: Record<string, SubjectInfo[]> = {
  // ════════════════════════════════════════════════════════════════
  // 1st Year — Common for all branches (Updated Revised Curriculum)
  // ════════════════════════════════════════════════════════════════
  'ALL-1st Semester': BTECH_FIRST_YEAR_SUBJECTS,
  'ALL-2nd Semester': BTECH_FIRST_YEAR_SUBJECTS,
  'ALL-First Year (All Subjects)': BTECH_FIRST_YEAR_SUBJECTS,
  'ALL-1st Year': BTECH_FIRST_YEAR_SUBJECTS,

  // ════════════════════════════════════════════════════════════════
  // CSE/IT Branch
  // ════════════════════════════════════════════════════════════════
  'CSE-3rd Semester': [
    { name: 'Data Structures Using C', fullName: 'Data Structures Using C' },
    { name: 'Intro to Emerging Technologies in ICT', fullName: 'Intro to Emerging Technologies in ICT' },
    { name: 'Computer Organisation', fullName: 'Computer Organisation' },
    { name: 'Python Programming', fullName: 'Python Programming' },
    { name: 'Engineering Mathematics-II', fullName: 'Engineering Mathematics-II' },
    { name: 'Digital Electronics', fullName: 'Digital Electronics' },
  ],
  'CSE-4th Semester': [
    { name: 'Economics & Management', fullName: 'Economics & Management' },
    { name: 'Engineering Mathematics-III', fullName: 'Engineering Mathematics-III' },
    { name: 'Operating System', fullName: 'Operating Systems' },
    { name: 'Software Engineering', fullName: 'Software Engineering' },
    { name: 'Principles of Programming Language', fullName: 'Principles of Programming Language' },
    { name: 'Web Technology', fullName: 'Web Technology' },
  ],
  'CSE-5th Semester': [
    { name: 'TOAFL', fullName: 'Theory of Automata and Formal Languages' },
    { name: 'DBMS', fullName: 'Database Management Systems' },
    { name: 'Data Science', fullName: 'Data Science' },
    { name: 'Computer Network', fullName: 'Computer Networks' },
    { name: 'DAA', fullName: 'Design and Analysis of Algorithms' },
    { name: 'Open Elective-I', fullName: 'Open Elective-I (OE-I)' },

  ],
  'CSE-6th Semester': [
    { name: 'Artificial Intelligence', fullName: 'Artificial Intelligence' },
    { name: 'Digital Image Processing', fullName: 'Digital Image Processing' },
    { name: 'Compiler Design', fullName: 'Compiler Design' },
    { name: 'Entrepreneurship', fullName: 'Entrepreneurship' },
    { name: 'Object Oriented System Design', fullName: 'Object Oriented System Design' },
    { name: 'Computer Graphics', fullName: 'Computer Graphics' },

  ],

  // ════════════════════════════════════════════════════════════════
  // ET Branch
  // ════════════════════════════════════════════════════════════════
  'ET-3rd Semester': [
    { name: 'Electronic Circuit Analysis (ECA)', fullName: 'Electronic Circuit Analysis (ECA)' },
    { name: 'Digital Electronics (DE)', fullName: 'Digital Electronics (DE)' },
    { name: 'Electrical Machines & Measurements Instrumentation (EMMI)', fullName: 'Electrical Machines & Measurements Instrumentation (EMMI)' },
    { name: 'Hardware Description Language (HDL)', fullName: 'Hardware Description Language (HDL)' },
    { name: 'Solid State Devices & Circuit (SSDC)', fullName: 'Solid State Devices & Circuit (SSDC)' },
    { name: 'Engineering Mathematics-II', fullName: 'Engineering Mathematics-II' },
  ],
  'ET-4th Semester': [
    { name: 'Data Structures Using C (DSUC)', fullName: 'Data Structures Using C (DSUC)' },
    { name: 'Engg. Mathematics-III', fullName: 'Engineering Mathematics-III' },
    { name: 'Engg. Economics & Management (E & M)', fullName: 'Engineering Economics & Management (E & M)' },
    { name: 'Electro Magnetic Field Theory (EMFT)', fullName: 'Electromagnetic Field Theory (EMFT)' },
    { name: 'Signals & Systems', fullName: 'Signals & Systems' },
    { name: 'Analog Circuits', fullName: 'Analog Circuits' },
  ],
  'ET-5th Semester': [
    { name: 'Antenna & Wave Propagation', fullName: 'Antenna & Wave Propagation' },
    { name: 'Analog Communication', fullName: 'Analog Communication' },
    { name: 'Linear System Theory (Control System)', fullName: 'Linear System Theory (Control System)' },
    { name: 'Microprocessor & Microcontrollers', fullName: 'Microprocessor & Microcontrollers' },
    { name: 'VLSI Technology', fullName: 'VLSI Technology' },
    { name: 'Open Elective-I', fullName: 'Open Elective-I (OE-I)' },
  ],
  'ET-6th Semester': [
    { name: 'Microwave Engineering', fullName: 'Microwave Engineering' },
    { name: 'Digital Signal Processing', fullName: 'Digital Signal Processing' },
    { name: 'Computer Networks', fullName: 'Computer Networks' },
    { name: 'Entrepreneurship', fullName: 'Entrepreneurship' },
  ],

  // ════════════════════════════════════════════════════════════════
  // EE Branch
  // ════════════════════════════════════════════════════════════════
  'EE-3rd Semester': [
    { name: 'Solid State Devices & Circuit (SSDC)', fullName: 'Solid State Devices & Circuit (SSDC)' },
    { name: 'Electrical Machines-I', fullName: 'Electrical Machines-I' },
    { name: 'Basic System Analysis', fullName: 'Basic System Analysis (BSA)' },
    { name: 'Electrical Machines & Measurements Instrumentation (EMMI)', fullName: 'Electrical Machines & Measurements Instrumentation (EMMI)' },
    { name: 'Engineering Mathematics-II', fullName: 'Engineering Mathematics-II' },
    { name: 'Electromagnetic Field Theory', fullName: 'Electromagnetic Field Theory' },
  ],
  'EE-4th Semester': [
    { name: 'Engineering Mathematics-III', fullName: 'Engineering Mathematics-III' },
    { name: 'Economics & Management (E & M)', fullName: 'Economics & Management (E & M)' },
    { name: 'Digital Electronics (DE)', fullName: 'Digital Electronics (DE)' },
    { name: 'Electrical Machine-II', fullName: 'Electrical Machine-II' },
    { name: 'Electrical Engg. Materials', fullName: 'Electrical Engg. Materials' },
    { name: 'Electronic Circuit Analysis (ECA)', fullName: 'Electronic Circuit Analysis (ECA)' },
  ],
  'EE-5th Semester': [
    { name: 'Electrical Machine design (EMD)', fullName: 'Electrical Machine design (EMD)' },
    { name: 'Power Systems-I', fullName: 'Power Systems-I' },
    { name: 'Control Systems', fullName: 'Control Systems' },
    { name: 'Micro-Processors', fullName: 'Micro-Processors' },
    { name: 'Utilization of Electrical Energy & Traction', fullName: 'Utilization of Electrical Energy & Traction' },
    { name: 'Open Elective-I', fullName: 'Open Elective-I (OE-I)' },
  ],
  'EE-6th Semester': [
    { name: 'Power Electronics', fullName: 'Power Electronics' },
    { name: 'Control Systems', fullName: 'Control Systems' },
    { name: 'Electrical Machines-II', fullName: 'Electrical Machines-II' },
    { name: 'Power System Analysis', fullName: 'Power System Analysis' },
    { name: 'Digital Signal Processing', fullName: 'Digital Signal Processing' },
    { name: 'ALL MID & ESE PYQs', fullName: 'ALL MID & ESE PYQs' },
  ],

  // ════════════════════════════════════════════════════════════════
  // ME Branch
  // ════════════════════════════════════════════════════════════════
  'ME-3rd Semester': [
    { name: 'Kinematics of Machine', fullName: 'Kinematics of Machine' },
    { name: 'Material Science', fullName: 'Material Science & Engineering' },
    { name: 'Machine Drawing', fullName: 'Machine Drawing' },
    { name: 'Engg. Thermodynamics', fullName: 'Engineering Thermodynamics' },
    { name: 'Strength of Material', fullName: 'Strength of Materials' },
    { name: 'Engg Mathematics-II', fullName: 'Engineering Mathematics-II' },
    { name: 'MES Notes', fullName: 'MES Notes' },
  ],
  'ME-4th Semester': [
    { name: 'Fluid Mechanics', fullName: 'Fluid Mechanics' },
    { name: 'Theory of Machines', fullName: 'Theory of Machines' },
    { name: 'Machine Design', fullName: 'Machine Design' },
    { name: 'Manufacturing Technology', fullName: 'Manufacturing Technology' },
    { name: 'Heat Transfer Operations (NCT 202)', fullName: 'Heat Transfer Operations (NCT 202)' },
    { name: 'Engineering Mathematics-III', fullName: 'Engineering Mathematics-III' },
    { name: 'Economics & Management', fullName: 'Economics & Management' },
  ],
  'ME-5th Semester': [
    { name: 'Engineering Mathematics-IV', fullName: 'Engineering Mathematics-IV' },
    { name: 'Heat Transfer', fullName: 'Heat Transfer' },
    { name: 'Machine Design', fullName: 'Machine Design' },
    { name: 'Theory of Machines-II', fullName: 'Theory of Machines-II' },
    { name: 'Industrial Engineering & Management', fullName: 'Industrial Engineering & Management' },
    { name: 'Open Elective-I', fullName: 'Open Elective-I (OE-I)' },
  ],
  'ME-6th Semester': [
    { name: 'Entrepreneurship', fullName: 'Entrepreneurship' },
  ],

  // ════════════════════════════════════════════════════════════════
  // CE Branch
  // ════════════════════════════════════════════════════════════════
  'CE-3rd Semester': [
    { name: 'Engineering Mathematics-II', fullName: 'Engineering Mathematics-II' },
    { name: 'Strength of Materials', fullName: 'Strength of Materials' },
    { name: 'Fluid Mechanics', fullName: 'Fluid Mechanics' },
    { name: 'Surveying', fullName: 'Surveying' },
    { name: 'Geotechnical Engineering', fullName: 'Geotechnical Engineering' },
    { name: 'Building Material & Construction', fullName: 'Building Material & Construction' },
  ],
  'CE-4th Semester': [
    { name: 'Engineering Mathematics-III', fullName: 'Engineering Mathematics-III' },
    { name: 'Strength of Materials', fullName: 'Strength of Materials' },
    { name: 'Surveying', fullName: 'Surveying' },
    { name: 'Structural Analysis', fullName: 'Structural Analysis' },
    { name: 'Geotechnical Engineering', fullName: 'Geotechnical Engineering' },
    { name: 'Hydraulics', fullName: 'Hydraulics & Hydraulic Machines' },
    { name: 'Concrete Technology', fullName: 'Concrete Technology' },
    { name: 'Economics & Management', fullName: 'Economics & Management' },
  ],
  'CE-5th Semester': [
    { name: 'Engineering Mathematics-IV', fullName: 'Engineering Mathematics-IV' },
    { name: 'Structural Analysis-II', fullName: 'Structural Analysis-II' },
    { name: 'Concrete Technology', fullName: 'Concrete Technology' },
    { name: 'Foundation Engineering', fullName: 'Foundation Engineering' },
    { name: 'Environmental Engineering', fullName: 'Environmental Engineering' },
    { name: 'Open Elective-I', fullName: 'Open Elective-I (OE-I)' },
  ],

  // ════════════════════════════════════════════════════════════════
  // CHE Branch
  // ════════════════════════════════════════════════════════════════
  'CHE-3rd Semester': [
    { name: 'Engineering Mathematics-II', fullName: 'Engineering Mathematics-II' },
    { name: 'Chemical Engineering Thermodynamics', fullName: 'Chemical Engineering Thermodynamics' },
    { name: 'Chemical Engineering Fluid Mechanics', fullName: 'Chemical Engineering Fluid Mechanics' },
    { name: 'Chemical Process calculations (CPC)', fullName: 'Chemical Process Calculations (CPC)' },
    { name: 'Economics & Management (E & M)', fullName: 'Economics & Management (E & M)' },
    { name: 'Principles of Food Processing & Preservation', fullName: 'Principles of Food Processing & Preservation' },
  ],
  'CHE-4th Semester': [
    { name: 'CEM-II', fullName: 'Chemical Engineering Methods-II (CEM-II)' },
    { name: 'Modern Analytical Techniques (NCY 202)', fullName: 'Modern Analytical Techniques (NCY 202)' },
    { name: 'CRE -I', fullName: 'Chemical Reaction Engineering-I (CRE-I)' },
    { name: 'Computer Oriented Numerical Methods (NMA 204)', fullName: 'Computer Oriented Numerical Methods (NMA 204)' },
    { name: 'Heat Transfer Operations (NCT 202)', fullName: 'Heat Transfer Operations / Process Heat Transfer (NCT 202)' },
    { name: 'MTO -I', fullName: 'Mass Transfer Operations-I (MTO-I)' },
  ],
  'CHE-5th Semester': [
    { name: 'Chemical Reaction Engineering (NCT)', fullName: 'Chemical Reaction Engineering (NCT)' },
    { name: 'Process Dynamics & Control', fullName: 'Process Dynamics & Control' },
    { name: 'Polymer Technology', fullName: 'Polymer Technology' },
    { name: 'Environmental Engineering', fullName: 'Environmental Engineering' },
    { name: 'Transport Phenomena', fullName: 'Transport Phenomena' },
    { name: 'Entrepreneurship', fullName: 'Entrepreneurship' },
  ],
  'CHE-6th Semester': [
    { name: 'Plant Design & Economics', fullName: 'Plant Design & Economics' },
    { name: 'Process Equipment Design', fullName: 'Process Equipment Design' },
    { name: 'Petroleum Refining', fullName: 'Petroleum Refining & Petrochemicals' },
    { name: 'Safety & Hazard Management', fullName: 'Safety & Hazard Management' },
    { name: 'Open Elective-I', fullName: 'Open Elective-I (OE-I)' },
  ],

  // ════════════════════════════════════════════════════════════════
  // Other branches (BE, LFT, PT, FT, OT)
  // ════════════════════════════════════════════════════════════════
  'BE-3rd Semester': [
    { name: 'Economics & Management', fullName: 'Economics & Management' },
    { name: 'Engineering Mathematics-II', fullName: 'Engineering Mathematics-II' },
    { name: 'Fluid Mechanics & Mechanical Operations', fullName: 'Fluid Mechanics & Mechanical Operations (FMMO)' },
    { name: 'Chemical Process Calculations', fullName: 'Chemical Process Calculations (CPC)' },
  ],
  'BE-4th Semester': [
    { name: 'Biochemistry (NBE 202)', fullName: 'Biochemistry (NBE 202)' },
    { name: 'Environmental Biotechnology (NBE 204)', fullName: 'Environmental Biotechnology (NBE 204)' },
    { name: 'Biochemical Analysis Lab. (NBE 206)', fullName: 'Biochemical Analysis Lab. (NBE 206)' },
    { name: 'Modern Analytical Techniques (NCY 202)', fullName: 'Modern Analytical Techniques (NCY 202)' },
    { name: 'Computer Oriented Numerical Methods (NMA 204)', fullName: 'Computer Oriented Numerical Methods (NMA 204)' },
    { name: 'Chemical Engineering Thermodynamics (NCT 204)', fullName: 'Chemical Engineering Thermodynamics (NCT 204)' },
    { name: 'Heat Transfer Operations (NCT 202)', fullName: 'Heat Transfer Operations (NCT 202)' },
  ],
  'BE-5th Semester': [
    { name: 'Mass Transfer Operations', fullName: 'Mass Transfer Operations (MTO)' },
    { name: 'Chemical Reaction Engineering (NCT)', fullName: 'Chemical Reaction Engineering (NCT)' },
    { name: 'Entrepreneurship', fullName: 'Entrepreneurship' },
    { name: 'Medical Imaging', fullName: 'Medical Imaging Techniques' },
    { name: 'Biomechanics', fullName: 'Biomechanics' },
    { name: 'Hospital Engineering', fullName: 'Hospital Engineering' },
    { name: 'Rehabilitation Engineering', fullName: 'Rehabilitation Engineering' },
  ],
  'BE-6th Semester': [
    { name: 'Bioreactor Design', fullName: 'Bioreactor Design & Analysis' },
    { name: 'Bioseparation Engineering', fullName: 'Bioseparation Engineering' },
    { name: 'Bioprocess Plant Design', fullName: 'Bioprocess Plant Design' },
    { name: 'Open Elective-I', fullName: 'Open Elective-I (OE-I)' },
  ],

  'LFT-3rd Semester': [
    { name: 'Fluid Mechanics & Mechanical Operations (FMMO) - NCT 201', fullName: 'Fluid Mechanics & Mechanical Operations (FMMO) - NCT 201' },
    { name: 'Chemical Process calculations (CPC)', fullName: 'Chemical Process Calculations (CPC)' },
    { name: 'Engineering Mathematics-II', fullName: 'Engineering Mathematics-II' },
    { name: 'Economics & Management (E & M)', fullName: 'Economics & Management (E & M)' },
    { name: 'Pre-Tanning & Tanning of Hides and Skins', fullName: 'Pre-Tanning & Tanning of Hides and Skins' },
    { name: 'Leather Microscopy & Skin Proteins', fullName: 'Leather Microscopy & Skin Proteins' },
    { name: 'Leather Microscopy & Skin PreTannages Lab', fullName: 'Leather Microscopy & Skin PreTannages Lab' },
  ],
  'LFT-4th Semester': [
    { name: 'Heat Transfer Operations (NCT 206)', fullName: 'Heat Transfer Operations (NCT 206)' },
    { name: 'Intro to Post tanning Operations', fullName: 'Intro to Post Tanning Operations' },
    { name: 'Chemical Engineering Thermodynamics (NCT 204)', fullName: 'Chemical Engineering Thermodynamics (NCT 204)' },
    { name: 'Analysis of Materials of Leather Manufacture (NLT 202)', fullName: 'Analysis of Materials of Leather Manufacture (NLT 202)' },
    { name: 'Analysis of Materials of Leather Manufacture Lab (NLT 210)', fullName: 'Analysis of Materials of Leather Manufacture Lab (NLT 210)' },
    { name: 'Introduction to Fashion Technology (NLT 208)', fullName: 'Introduction to Fashion Technology (NLT 208)' },
    { name: 'Computer Oriented Numerical Methods (NMA 204)', fullName: 'Computer Oriented Numerical Methods (NMA 204)' },
    { name: 'Modern Analytical Techniques (NCY 202)', fullName: 'Modern Analytical Techniques (NCY 202)' },
  ],
  'LFT-5th Semester': [
    { name: 'Mass Transfer Operations', fullName: 'Mass Transfer Operations (MTO)' },
    { name: 'Chemical Reaction Engineering (NCT)', fullName: 'Chemical Reaction Engineering (NCT)' },
    { name: 'Entrepreneurship', fullName: 'Entrepreneurship' },
    { name: 'Leather Finishing', fullName: 'Leather Finishing' },
    { name: 'Quality Control', fullName: 'Quality Control in Leather' },
    { name: 'Leather Goods', fullName: 'Leather Goods Manufacturing' },
    { name: 'Environmental Management', fullName: 'Environmental Management' },
  ],
  'LFT-6th Semester': [
    { name: 'Advanced Leather Processing', fullName: 'Advanced Leather Processing' },
    { name: 'Footwear Machinery & Automation', fullName: 'Footwear Machinery & Automation' },
    { name: 'Leather Product Design & Styling', fullName: 'Leather Product Design & Styling' },
    { name: 'Open Elective-I', fullName: 'Open Elective-I (OE-I)' },
  ],

  // Paint Technology (PT)
  'PT-3rd Semester': [
    { name: 'Engineering Mathematics-II', fullName: 'Engineering Mathematics-II' },
    { name: 'Fluid Mechanics and Mechanical Operations', fullName: 'Fluid Mechanics and Mechanical Operations' },
    { name: 'Introduction to Surface Coatings and their Components', fullName: 'Introduction to Surface Coatings and their Components' },
    { name: 'Technology of Organic, Functional and Effect Pigments', fullName: 'Technology of Organic, Functional and Effect Pigments' },
    { name: 'Chemical Process Calculations', fullName: 'Chemical Process Calculations' },
    { name: 'Economics and Management', fullName: 'Economics and Management' },
    { name: 'Introduction to Surface Coatings and their Components Lab', fullName: 'Introduction to Surface Coatings and their Components Lab' },
  ],
  'PT-4th Semester': [
    { name: 'Modern Analytical Techniques (NCY 202)', fullName: 'Modern Analytical Techniques (NCY 202)' },
    { name: 'Computer Oriented Numerical Methods (NMA 204)', fullName: 'Computer Oriented Numerical Methods (NMA 204)' },
    { name: 'Technology of Natural Resins, Alkyds and Polyesters', fullName: 'Technology of Natural Resins, Alkyds and Polyesters' },
    { name: 'Chemical Engineering Thermodynamics (NCT 204)', fullName: 'Chemical Engineering Thermodynamics (NCT 204)' },
    { name: 'Heat Transfer Operations (NCT 202)', fullName: 'Heat Transfer Operations (NCT 202)' },
    { name: 'Technology of Inorganic Pigments and Extenders', fullName: 'Technology of Inorganic Pigments and Extenders' },
    { name: 'Pigments and Extenders Lab', fullName: 'Pigments and Extenders Lab' },
  ],
  'PT-5th Semester': [
    { name: 'Technology of Formulation and Manufacture of Coatings', fullName: 'Technology of Formulation and Manufacture of Coatings' },
    { name: 'Technology of Synthetic Resins and Polymers', fullName: 'Technology of Synthetic Resins and Polymers' },
    { name: 'Technology of Paint and Coating Additives', fullName: 'Technology of Paint and Coating Additives' },
    { name: 'Mass Transfer Operations', fullName: 'Mass Transfer Operations (MTO)' },
    { name: 'Chemical Reaction Engineering (NCT)', fullName: 'Chemical Reaction Engineering (NCT)' },
    { name: 'Technology of Synthetic Resins and Polymers Lab', fullName: 'Technology of Synthetic Resins and Polymers Lab' },
    { name: 'Entrepreneurship', fullName: 'Entrepreneurship' },
  ],
  'PT-6th Semester': [
    { name: 'Instrumentation & Process Control', fullName: 'Instrumentation & Process Control' },
    { name: 'Technology of Surface Preparation, Treatments and Coating Applications', fullName: 'Technology of Surface Preparation, Treatments and Coating Applications' },
    { name: 'Characterization, Analysis and Evaluation of Coatings', fullName: 'Characterization, Analysis and Evaluation of Coatings' },
    { name: 'Technology of Printing Inks and Coatings', fullName: 'Technology of Printing Inks and Coatings' },
    { name: 'Characterization, Analysis and Evaluation of Coatings Lab', fullName: 'Characterization, Analysis and Evaluation of Coatings Lab' },
    { name: 'Basic Paint Technology', fullName: 'Basic Paint Technology' },
    { name: 'Open Elective-I', fullName: 'Open Elective-I (OE-I)' },
  ],

  // Plastic Technology (PL)
  'PL-3rd Semester': [
    { name: 'Engineering Mathematics-II', fullName: 'Engineering Mathematics-II' },
    { name: 'Fluid Mechanics & Mechanical Operations', fullName: 'Fluid Mechanics & Mechanical Operations' },
    { name: 'Introduction to Polymer Chemistry', fullName: 'Introduction to Polymer Chemistry' },
    { name: 'Polymerization Engineering-I', fullName: 'Polymerization Engineering-I' },
    { name: 'Chemical Process Calculations', fullName: 'Chemical Process Calculations' },
    { name: 'Economics & Management', fullName: 'Economics & Management' },
    { name: 'Polymer Chemistry LAB', fullName: 'Polymer Chemistry LAB' },
  ],
  'PL-4th Semester': [
    { name: 'Modern Analytical Techniques (NCY 202)', fullName: 'Modern Analytical Techniques (NCY 202)' },
    { name: 'Computer Oriented Numerical Methods (NMA 204)', fullName: 'Computer Oriented Numerical Methods (NMA 204)' },
    { name: 'Processing of Polymers -I', fullName: 'Processing of Polymers -I' },
    { name: 'Chemical Engineering Thermodynamics (NCT 204)', fullName: 'Chemical Engineering Thermodynamics (NCT 204)' },
    { name: 'Heat Transfer Operations (NCT 202)', fullName: 'Heat Transfer Operations (NCT 202)' },
    { name: 'Polymerization Engineering-II', fullName: 'Polymerization Engineering-II' },
    { name: 'Polymerization Engineering Lab', fullName: 'Polymerization Engineering Lab' },
  ],
  'PL-5th Semester': [
    { name: 'Processing of Polymers -II', fullName: 'Processing of Polymers -II' },
    { name: 'Plastic Mould Design and Dies', fullName: 'Plastic Mould Design and Dies' },
    { name: 'Polymer Rheology and Testing', fullName: 'Polymer Rheology and Testing' },
    { name: 'Mass Transfer Operations', fullName: 'Mass Transfer Operations (MTO)' },
    { name: 'Chemical Reaction Engineering (NCT)', fullName: 'Chemical Reaction Engineering (NCT)' },
    { name: 'Polymer Testing Lab', fullName: 'Polymer Testing Lab' },
    { name: 'Entrepreneurship', fullName: 'Entrepreneurship' },
  ],
  'PL-6th Semester': [
    { name: 'Instrumentation & Process Control', fullName: 'Instrumentation & Process Control' },
    { name: 'Structure & Properties Relationship of Polymers', fullName: 'Structure & Properties Relationship of Polymers' },
    { name: 'Rubber Technology', fullName: 'Rubber Technology' },
    { name: 'Polymer Composite', fullName: 'Polymer Composite' },
    { name: 'Polymer Characterization Lab', fullName: 'Polymer Characterization Lab' },
    { name: 'Introduction to Polymer Science', fullName: 'Introduction to Polymer Science' },
    { name: 'Open Elective-I', fullName: 'Open Elective-I (OE-I)' },
  ],

  // BioTechnology (BT)
  'BT-3rd Semester': [
    { name: 'BioChemistry Notes', fullName: 'BioChemistry' },
    { name: 'Immunology & Immunotechnology', fullName: 'Immunology & Immunotechnology' },
    { name: 'IPR, Ethics & Patenting in Biotechnology', fullName: 'IPR, Ethics & Patenting in Biotechnology' },
    { name: 'Micro Biology', fullName: 'Micro Biology' },
    { name: 'Plant & Animal Biotechnology', fullName: 'Plant & Animal Biotechnology' },
    { name: 'Analytical Techniques in Biotechnology', fullName: 'Analytical Techniques in Biotechnology' },
  ],
  'BT-4th Semester': [
    { name: 'Micro Biology - LAB', fullName: 'Micro Biology - LAB' },
    { name: 'Agriculture BioTechnology', fullName: 'Agriculture BioTechnology' },
    { name: 'Bio-Informatics Notes', fullName: 'Bio-Informatics' },
    { name: 'Bio-Process Engg.', fullName: 'Bio-Process Engg.' },
    { name: 'Food Bio-Technology', fullName: 'Food Bio-Technology' },
    { name: 'Intro. to BioNanoTechnology', fullName: 'Intro. to BioNanoTechnology' },
    { name: 'Molecular Biology', fullName: 'Molecular Biology' },
  ],
  'BT-5th Semester': [
    { name: 'Mass Transfer Operations', fullName: 'Mass Transfer Operations (MTO)' },
    { name: 'Bioprocess Engineering', fullName: 'Bioprocess Engineering' },
    { name: 'Bio-Instrumentation', fullName: 'Bio-Instrumentation' },
    { name: 'Genetic Engineering', fullName: 'Genetic Engineering' },
    { name: 'Enzyme Technology', fullName: 'Enzyme Technology' },
    { name: 'Biomass Energy', fullName: 'Biomass Energy' },
  ],
  'BT-6th Semester': [
    { name: 'Bioprocess Engineering', fullName: 'Bioprocess Engineering' },
    { name: 'Genetic Engineering', fullName: 'Genetic Engineering' },
    { name: 'Immunotechnology', fullName: 'Immunotechnology' },
    { name: 'Bioinformatics', fullName: 'Bioinformatics' },
    { name: 'Open Elective-I', fullName: 'Open Elective-I (OE-I)' },
  ],

  'FT-3rd Semester': [
    { name: 'Fluid Mechanics & Mechanical Operations (FMMO)', fullName: 'Fluid Mechanics & Mechanical Operations (FMMO)' },
    { name: 'Chemical Process calculations (CPC)', fullName: 'Chemical Process Calculations (CPC)' },
    { name: 'Engineering Mathematics-II', fullName: 'Engineering Mathematics-II' },
    { name: 'Economics & Management (E & M)', fullName: 'Economics & Management (E & M)' },
    { name: 'Microbiology & BioChemistry of Food', fullName: 'Microbiology & BioChemistry of Food' },
    { name: 'Fundamentals of Food Science & Human Nutrition', fullName: 'Fundamentals of Food Science & Human Nutrition' },
    { name: 'Food Analysis Lab', fullName: 'Food Analysis Lab' },
  ],
  'FT-4th Semester': [
    { name: 'Dairy Technology', fullName: 'Dairy Technology' },
    { name: 'Cereal Technology', fullName: 'Cereal Technology' },
    { name: 'Food Preservation', fullName: 'Food Preservation' },
    { name: 'Engineering Mathematics-III', fullName: 'Engineering Mathematics-III' },
    { name: 'Economics & Management', fullName: 'Economics & Management' },
  ],
  'FT-5th Semester': [
    { name: 'Engineering Mathematics-IV', fullName: 'Engineering Mathematics-IV' },
    { name: 'Food Microbiology', fullName: 'Food Microbiology' },
    { name: 'Food Engineering', fullName: 'Food Engineering' },
    { name: 'Food Processing Technology-II', fullName: 'Food Processing Technology-II' },
    { name: 'Food Quality Control & Safety', fullName: 'Food Quality Control & Safety' },
    { name: 'Mass Transfer Operations', fullName: 'Mass Transfer Operations (MTO)' },
    { name: 'Chemical Reaction Engineering (NCT)', fullName: 'Chemical Reaction Engineering (NCT)' },
    { name: 'Entrepreneurship', fullName: 'Entrepreneurship' },
  ],
  'FT-6th Semester': [
    { name: 'Food Process Equipment Design', fullName: 'Food Process Equipment Design' },
    { name: 'Bakery & Confectionery Technology', fullName: 'Bakery & Confectionery Technology' },
    { name: 'Beverage Technology', fullName: 'Beverage Technology' },
    { name: 'Open Elective-I', fullName: 'Open Elective-I (OE-I)' },
  ],

  'OT-3rd Semester': [
    { name: 'Chemical Process calculations', fullName: 'Chemical Process Calculations (CPC)' },
    { name: 'Fluid Mechanics & Mechanical Operations', fullName: 'Fluid Mechanics & Mechanical Operations (FMMO)' },
    { name: 'Engineering Mathematics-II', fullName: 'Engineering Mathematics-II' },
    { name: 'Economics & Management', fullName: 'Economics & Management' },
    { name: 'Source Composition Characterization of Oils,Fat & Waxes', fullName: 'Source Composition Characterization of Oils, Fat & Waxes' },
    { name: 'Oil & Oilseed Analysis Lab', fullName: 'Oil & Oilseed Analysis Lab' },
    { name: 'Chemistry of Oil & Applied Product', fullName: 'Chemistry of Oil & Applied Product' },
  ],
  'OT-4th Semester': [
    { name: 'Modern Analytical Techniques (NCY 202)', fullName: 'Modern Analytical Techniques (NCY 202)' },
    { name: 'Heat Transfer Operations (NCT 202)', fullName: 'Heat Transfer Operations (NCT 202)' },
    { name: 'Chemical Engineering Thermodynamics (NCT 204)', fullName: 'Chemical Engineering Thermodynamics (NCT 204)' },
    { name: 'Computer Oriented Numerical Methods (NMA 204)', fullName: 'Computer Oriented Numerical Methods (NMA 204)' },
    { name: 'Expression & Extraction Technique of Oil Bearing Materials', fullName: 'Expression & Extraction Technique of Oil Bearing Materials' },
    { name: 'Essential Oil and Cosmetics', fullName: 'Essential Oil and Cosmetics' },
    { name: 'Oil Characterization Lab', fullName: 'Oil Characterization Lab' },
  ],
  'OT-5th Semester': [
    { name: 'Mass Transfer Operations', fullName: 'Mass Transfer Operations (MTO)' },
    { name: 'Chemical Reaction Engineering (NCT)', fullName: 'Chemical Reaction Engineering (NCT)' },
    { name: 'Entrepreneurship', fullName: 'Entrepreneurship' },
    { name: 'Cosmetic Technology', fullName: 'Cosmetic Technology' },
    { name: 'Quality Control', fullName: 'Quality Control in Oil' },
    { name: 'Process Engineering', fullName: 'Process Engineering' },
    { name: 'Environmental Science', fullName: 'Environmental Science' },
  ],
  'OT-6th Semester': [
    { name: 'Surfactant & Detergent Technology', fullName: 'Surfactant & Detergent Technology' },
    { name: 'Oleochemicals & Bio-fuels', fullName: 'Oleochemicals & Bio-fuels' },
    { name: 'Plant Layout & Energy Conservation', fullName: 'Plant Layout & Energy Conservation' },
    { name: 'Open Elective-I', fullName: 'Open Elective-I (OE-I)' },
  ],

  // ════════════════════════════════════════════════════════════════
  // 7th Semester (All Branches with Open Elective-II / OE2)
  // ════════════════════════════════════════════════════════════════
  'CSE-7th Semester': [
    { name: 'SEMINAR', fullName: 'SEMINAR' },
    { name: 'INDUSTRIAL TRAINING', fullName: 'INDUSTRIAL TRAINING' },
    { name: 'MINOR PROJECT', fullName: 'MINOR PROJECT' },
    { name: 'MACHINE LEARNING (PE-IV)', fullName: 'MACHINE LEARNING (PE-IV)' },
    { name: 'SOFTWARE PROJECT MANAGEMENT (PE-III)', fullName: 'SOFTWARE PROJECT MANAGEMENT (PE-III)' },
    { name: 'SOFTWARE TESTING (PE-II)', fullName: 'SOFTWARE TESTING (PE-II)' },
    { name: 'OE-II', fullName: 'OE-II (Open Elective-II)' },
  ],
  'IT-7th Semester': [
    { name: 'SEMINAR', fullName: 'SEMINAR' },
    { name: 'INDUSTRIAL TRAINING', fullName: 'INDUSTRIAL TRAINING' },
    { name: 'MINOR PROJECT', fullName: 'MINOR PROJECT' },
    { name: 'MACHINE LEARNING (PE-IV)', fullName: 'MACHINE LEARNING (PE-IV)' },
    { name: 'SOFTWARE PROJECT MANAGEMENT (PE-III)', fullName: 'SOFTWARE PROJECT MANAGEMENT (PE-III)' },
    { name: 'SOFTWARE TESTING (PE-II)', fullName: 'SOFTWARE TESTING (PE-II)' },
    { name: 'OE-II', fullName: 'OE-II (Open Elective-II)' },
  ],
  'CSE-AIML-7th Semester': [
    { name: 'SEMINAR', fullName: 'SEMINAR' },
    { name: 'INDUSTRIAL TRAINING', fullName: 'INDUSTRIAL TRAINING' },
    { name: 'MINOR PROJECT', fullName: 'MINOR PROJECT' },
    { name: 'MACHINE LEARNING (PE-IV)', fullName: 'MACHINE LEARNING (PE-IV)' },
    { name: 'SOFTWARE PROJECT MANAGEMENT (PE-III)', fullName: 'SOFTWARE PROJECT MANAGEMENT (PE-III)' },
    { name: 'SOFTWARE TESTING (PE-II)', fullName: 'SOFTWARE TESTING (PE-II)' },
    { name: 'OE-II', fullName: 'OE-II (Open Elective-II)' },
  ],
  'ET-7th Semester': [
    { name: 'Wireless Communication', fullName: 'Wireless Communication' },
    { name: 'Embedded System Design', fullName: 'Embedded System Design' },
    { name: 'Open Elective-II', fullName: 'Open Elective-II (OE-II)' },
  ],
  'EE-7th Semester': [
    { name: 'Electric Drives & Control', fullName: 'Electric Drives & Control' },
    { name: 'Renewable Energy Systems', fullName: 'Renewable Energy Systems' },
    { name: 'Open Elective-II', fullName: 'Open Elective-II (OE-II)' },
  ],
  'ME-7th Semester': [
    { name: 'Automobile Engineering', fullName: 'Automobile Engineering' },
    { name: 'Power Plant Engineering', fullName: 'Power Plant Engineering' },
    { name: 'Open Elective-II', fullName: 'Open Elective-II (OE-II)' },
  ],
  'CE-7th Semester': [
    { name: 'Bridge Engineering', fullName: 'Bridge Engineering' },
    { name: 'Earthquake Engineering', fullName: 'Earthquake Engineering' },
    { name: 'Open Elective-II', fullName: 'Open Elective-II (OE-II)' },
  ],
  'CHE-7th Semester': [
    { name: 'Petrochemical Engineering', fullName: 'Petrochemical Engineering' },
    { name: 'Transport Phenomena-II', fullName: 'Transport Phenomena-II' },
    { name: 'Open Elective-II', fullName: 'Open Elective-II (OE-II)' },
  ],
  'BE-7th Semester': [
    { name: 'Downstream Processing', fullName: 'Downstream Processing' },
    { name: 'Biochemical Plant Design', fullName: 'Biochemical Plant Design' },
    { name: 'Open Elective-II', fullName: 'Open Elective-II (OE-II)' },
  ],
  'LFT-7th Semester': [
    { name: 'Advanced Footwear Design', fullName: 'Advanced Footwear Design' },
    { name: 'Leather Industry Waste Management', fullName: 'Leather Industry Waste Management' },
    { name: 'Open Elective-II', fullName: 'Open Elective-II (OE-II)' },
  ],
  'PT-7th Semester': [
    { name: 'Corrosion Control', fullName: 'Corrosion Science & Engineering' },
    { name: 'Open Elective-II', fullName: 'Open Elective-II (OE-II)' },
  ],
  'PL-7th Semester': [
    { name: 'Polymer Blends & Alloys', fullName: 'Polymer Blends & Alloys' },
    { name: 'Advanced Polymer Processing', fullName: 'Advanced Polymer Processing' },
    { name: 'Open Elective-II', fullName: 'Open Elective-II (OE-II)' },
  ],
  'FT-7th Semester': [
    { name: 'Food Biotechnology', fullName: 'Food Biotechnology' },
    { name: 'Food Plant Layout & Design', fullName: 'Food Plant Layout & Design' },
    { name: 'Open Elective-II', fullName: 'Open Elective-II (OE-II)' },
  ],
  'OT-7th Semester': [
    { name: 'Fat Modification Processes', fullName: 'Fat Modification Processes' },
    { name: 'Quality Assurance in Oil Industry', fullName: 'Quality Assurance in Oil Industry' },
    { name: 'Open Elective-II', fullName: 'Open Elective-II (OE-II)' },
  ],
  'BT-7th Semester': [
    { name: 'Stem Cell & Tissue Engineering', fullName: 'Stem Cell & Tissue Engineering' },
    { name: 'Metabolic Engineering', fullName: 'Metabolic Engineering' },
    { name: 'Open Elective-II', fullName: 'Open Elective-II (OE-II)' },
  ],

  // ════════════════════════════════════════════════════════════════
  // 8th Semester (All Branches with Open Elective-III)
  // ════════════════════════════════════════════════════════════════
  'CSE-8th Semester': [
    { name: 'Deep Learning & Artificial Intelligence', fullName: 'Deep Learning & Artificial Intelligence' },
    { name: 'Big Data Analytics', fullName: 'Big Data Analytics' },
    { name: 'Cyber Security & Laws', fullName: 'Cyber Security & Laws' },
    { name: 'Departmental Elective', fullName: 'Departmental Elective' },
    { name: 'Major Project / Seminar', fullName: 'Major Project / Seminar' },
    { name: 'Open Elective-III', fullName: 'Open Elective-III (OE-III)' },
  ],
  'IT-8th Semester': [
    { name: 'Deep Learning & Artificial Intelligence', fullName: 'Deep Learning & Artificial Intelligence' },
    { name: 'Big Data Analytics', fullName: 'Big Data Analytics' },
    { name: 'Cyber Security & Laws', fullName: 'Cyber Security & Laws' },
    { name: 'Departmental Elective', fullName: 'Departmental Elective' },
    { name: 'Major Project / Seminar', fullName: 'Major Project / Seminar' },
    { name: 'Open Elective-III', fullName: 'Open Elective-III (OE-III)' },
  ],
  'CSE-AIML-8th Semester': [
    { name: 'Deep Learning & Artificial Intelligence', fullName: 'Deep Learning & Artificial Intelligence' },
    { name: 'Big Data Analytics', fullName: 'Big Data Analytics' },
    { name: 'Cyber Security & Laws', fullName: 'Cyber Security & Laws' },
    { name: 'Departmental Elective', fullName: 'Departmental Elective' },
    { name: 'Major Project / Seminar', fullName: 'Major Project / Seminar' },
    { name: 'Open Elective-III', fullName: 'Open Elective-III (OE-III)' },
  ],
  'ET-8th Semester': [
    { name: 'Open Elective-III', fullName: 'Open Elective-III (OE-III)' },
  ],
  'EE-8th Semester': [
    { name: 'Open Elective-III', fullName: 'Open Elective-III (OE-III)' },
  ],
  'ME-8th Semester': [
    { name: 'Open Elective-III', fullName: 'Open Elective-III (OE-III)' },
  ],
  'CE-8th Semester': [
    { name: 'Open Elective-III', fullName: 'Open Elective-III (OE-III)' },
  ],
  'CHE-8th Semester': [
    { name: 'Open Elective-II', fullName: 'Open Elective-II (OE-II)' },
    { name: 'Open Elective-III', fullName: 'Open Elective-III (OE-III)' },
  ],
  'BE-8th Semester': [
    { name: 'Open Elective-II', fullName: 'Open Elective-II (OE-II)' },
    { name: 'Open Elective-III', fullName: 'Open Elective-III (OE-III)' },
  ],
  'LFT-8th Semester': [
    { name: 'Open Elective-II', fullName: 'Open Elective-II (OE-II)' },
    { name: 'Open Elective-III', fullName: 'Open Elective-III (OE-III)' },
  ],
  'PT-8th Semester': [
    { name: 'Open Elective-II', fullName: 'Open Elective-II (OE-II)' },
    { name: 'Open Elective-III', fullName: 'Open Elective-III (OE-III)' },
  ],
  'PL-8th Semester': [
    { name: 'Open Elective-II', fullName: 'Open Elective-II (OE-II)' },
    { name: 'Open Elective-III', fullName: 'Open Elective-III (OE-III)' },
  ],
  'FT-8th Semester': [
    { name: 'Open Elective-II', fullName: 'Open Elective-II (OE-II)' },
    { name: 'Open Elective-III', fullName: 'Open Elective-III (OE-III)' },
  ],
  'OT-8th Semester': [
    { name: 'Open Elective-II', fullName: 'Open Elective-II (OE-II)' },
    { name: 'Open Elective-III', fullName: 'Open Elective-III (OE-III)' },
  ],
  'BT-8th Semester': [
    { name: 'Open Elective-II', fullName: 'Open Elective-II (OE-II)' },
    { name: 'Open Elective-III', fullName: 'Open Elective-III (OE-III)' },
  ],

  // ════════════════════════════════════════════════════════════════
  // BBA Semesters (HBTU Kanpur Official Curriculum)
  // ════════════════════════════════════════════════════════════════
  'BBA-1st Semester': [
    { name: 'Principles and Practices of Management (BBA 101)', fullName: 'Principles and Practices of Management (BBA 101)' },
    { name: 'Micro Economics (BBA 103)', fullName: 'Micro Economics (BBA 103)' },
    { name: 'Business Environment (BBA 105)', fullName: 'Business Environment (BBA 105)' },
    { name: 'Accounting-I (BBA 107)', fullName: 'Accounting-I (BBA 107)' },
    { name: 'Computer Applications in Management (BBA 109)', fullName: 'Computer Applications in Management (BBA 109)' },
    { name: 'Personality Development (BBA 191)', fullName: 'Personality Development (BBA 191)' },
  ],
  'BBA-2nd Semester': [
    { name: 'Organisational Behaviour (BBA 102)', fullName: 'Organisational Behaviour (BBA 102)' },
    { name: 'Macro Economics (BBA 104)', fullName: 'Macro Economics (BBA 104)' },
    { name: 'Business Communication (BBA 106)', fullName: 'Business Communication (BBA 106)' },
    { name: 'Accounting-II (BBA 108)', fullName: 'Accounting-II (BBA 108)' },
    { name: 'Quantitative Techniques (BBA 110)', fullName: 'Quantitative Techniques (BBA 110)' },
    { name: 'Communication Skills-I (BBA 192)', fullName: 'Communication Skills-I (BBA 192)' },
  ],
  'BBA-3rd Semester': [
    { name: 'Finance Management (BBA 201)', fullName: 'Finance Management (BBA 201)' },
    { name: 'Marketing Management (BBA 203)', fullName: 'Marketing Management (BBA 203)' },
    { name: 'Human Resource Management (BBA 205)', fullName: 'Human Resource Management (BBA 205)' },
    { name: 'Operations Management (BBA 207)', fullName: 'Operations Management (BBA 207)' },
    { name: 'IT Applications in Management (BBA 209)', fullName: 'IT Applications in Management (BBA 209)' },
    { name: 'GD and Public Speaking (BBA 291)', fullName: 'GD and Public Speaking (BBA 291)' },
  ],
  'BBA-4th Semester': [
    { name: 'Taxation Management (BBA 202)', fullName: 'Taxation Management (BBA 202)' },
    { name: 'Customer Relationship Management (BBA 204)', fullName: 'Customer Relationship Management (BBA 204)' },
    { name: 'Industrial Relations (BBA 206)', fullName: 'Industrial Relations (BBA 206)' },
    { name: 'Logistics and Supply Chain Management (BBA 208)', fullName: 'Logistics and Supply Chain Management (BBA 208)' },
    { name: 'Business Statistics (BBA 210)', fullName: 'Business Statistics (BBA 210)' },
    { name: 'Communication Skills-II (BBA 292)', fullName: 'Communication Skills-II (BBA 292)' },
  ],
  'BBA-5th Semester': [
    { name: 'Entrepreneurship and Startup (BBA 301)', fullName: 'Entrepreneurship and Startup (BBA 301)' },
    { name: 'Business Policy (BBA 303)', fullName: 'Business Policy (BBA 303)' },
    { name: 'Business Ethics and Corporate Governance (BBA 305)', fullName: 'Business Ethics and Corporate Governance (BBA 305)' },
    { name: 'Business Laws (BBA 307)', fullName: 'Business Laws (BBA 307)' },
    { name: 'Elective I (BBA 309/311)', fullName: 'Elective I (BBA 309/311)' },
    { name: 'Internship / Training (BBA 391)', fullName: 'Internship / Training (BBA 391)' },
  ],
  'BBA-6th Semester': [
    { name: 'Family Business Management (BBA 302)', fullName: 'Family Business Management (BBA 302)' },
    { name: 'Strategic Management (BBA 304)', fullName: 'Strategic Management (BBA 304)' },
    { name: 'E-Commerce (BBA 306)', fullName: 'E-Commerce (BBA 306)' },
    { name: 'MIS (BBA 308)', fullName: 'MIS (BBA 308)' },
    { name: 'Elective II (BBA 310/312)', fullName: 'Elective II (BBA 310/312)' },
    { name: 'Seminar / Project (BBA 392)', fullName: 'Seminar / Project (BBA 392)' },
  ],

  // ── BS-MS Subjects ───────────────────────────────────────────────
  'BSMS-1st Semester': BTECH_FIRST_YEAR_SUBJECTS,
  'BSMS-2nd Semester': BTECH_FIRST_YEAR_SUBJECTS,
  'BSMS-First Year (All Subjects)': BTECH_FIRST_YEAR_SUBJECTS,
  'BSMS-3rd Semester': [
    { name: 'Engineering Mathematics-II', fullName: 'Engineering Mathematics-II (Calculus & ODEs)' },
    { name: 'Economics & Management', fullName: 'Economics & Management (Business Principles)' },
    { name: 'Statistical Methods', fullName: 'Statistical Methods (Probability & Estimation)' },
    { name: 'Data Structures & Algorithms', fullName: 'Data Structures & Algorithms (DSA)' },
    { name: 'Probability & Random Processes', fullName: 'Probability & Random Processes (PRP)' },
    { name: 'Data Science', fullName: 'Data Science (Statistics & Machine Learning Foundations)' },
    { name: 'Real Analysis', fullName: 'Real Analysis (Mathematical Rigor & Proofs)' },
  ],
  'BSMS-4th Semester': [
    { name: 'Engineering Mathematics-III', fullName: 'Engineering Mathematics-III (PDE & Complex Variables)' },
    { name: 'Computer Oriented Numerical Methods (NMA 204)', fullName: 'Computer Oriented Numerical Methods (NMA 204)' },
    { name: 'Numerical Optimization', fullName: 'Numerical Optimization (Algorithms & Models)' },
    { name: 'Discrete Maths Structure', fullName: 'Discrete Mathematical Structures (DMS)' },
    { name: 'Computational Linear Algebra (CLA)', fullName: 'Computational Linear Algebra (CLA)' },
    { name: 'R for Data Science', fullName: 'R Programming for Data Science' },
  ],
  'BSMS-5th Semester': [
    { name: 'Entrepreneurship', fullName: 'Entrepreneurship' },
    { name: 'Principles of Data Science', fullName: 'Principles of Data Science' },
    { name: 'Machine Learning', fullName: 'Machine Learning (Algorithms & Supervised Learning)' },
    { name: 'Modern Algebra', fullName: 'Modern Algebra (Groups, Rings & Fields)' },
    { name: 'Topology & Geometry', fullName: 'Topology & Geometry' },
    { name: 'Computational Statistics', fullName: 'Computational Statistics' },
    { name: 'Data Science Lab - 3', fullName: 'Data Science Lab - 3 (Practical Implementation)' },
  ],
  'BSMS-6th Semester': [
    { name: 'Deep Learning', fullName: 'Deep Learning (Neural Networks & Architectures)' },
    { name: 'Fundamental of Computing', fullName: 'Fundamental of Computing (TOC & Automata)' },
    { name: 'Functional Analysis', fullName: 'Functional Analysis (Banach & Hilbert Spaces)' },
    { name: 'Big Data Analytics', fullName: 'Big Data Analytics (Hadoop, Spark & Pipelines)' },
    { name: 'Program Elective (POC)', fullName: 'Program Elective (POC)' },
    { name: 'Open Elective (OEC)', fullName: 'Open Elective (OEC)' },
    { name: 'Multivariate Analysis', fullName: 'Multivariate Statistical Analysis' },
  ],
  'BSMS-7th Semester': [
    { name: 'Advanced Research Methodology', fullName: 'Advanced Research Methodology & Scientific Writing' },
    { name: 'Scientific Computing & Modeling', fullName: 'Scientific Computing & Simulation Models' },
    { name: 'Specialization Core - I', fullName: 'Advanced Specialization Core Topic I' },
  ],
  'BSMS-8th Semester': [
    { name: 'Specialization Core - II', fullName: 'Advanced Specialization Core Topic II' },
    { name: 'Research Project Phase - 1', fullName: 'Masters Research Project & Dissertation (Phase 1)' },
  ],
  'BSMS-9th Semester': [
    { name: 'Master Dissertation - Phase I', fullName: 'Integrated Masters Research & Thesis Work' },
    { name: 'Department Colloquium', fullName: 'Research Seminar & Colloquium' },
  ],
  'BSMS-10th Semester': [
    { name: 'Final Masters Thesis & Viva', fullName: 'Final Master Dissertation Defense & Publication' },
  ],

  // ── MBA Subjects ─────────────────────────────────────────────────
  'MBA-1st Semester': [
    { name: 'Managerial Economics', fullName: 'Managerial Economics' },
    { name: 'Business Environment', fullName: 'Business Environment & Policy' },
    { name: 'Business Statistics', fullName: 'Business Statistics & Analytics' },
    { name: 'Business Communication', fullName: 'Business Communication & Soft Skills' },
    { name: 'Computer Applications', fullName: 'Computer Applications in Management' },
    { name: 'Financial Accounting', fullName: 'Financial Accounting & Reporting' },
    { name: 'Principles of Management', fullName: 'Principles and Practice of Management' },
  ],
  'MBA-2nd Semester': [
    { name: 'Marketing Management', fullName: 'Marketing Management' },
    { name: 'Financial Management', fullName: 'Financial Management & Corporate Finance' },
    { name: 'Human Resource Management', fullName: 'Human Resource Management (HRM)' },
    { name: 'Operations Research', fullName: 'Operations Research & Supply Chain' },
    { name: 'Research Methodology', fullName: 'Business Research Methodology' },
    { name: 'Cost & Management Accounting', fullName: 'Cost & Management Accounting' },
  ],
  'MBA-3rd Semester': [
    { name: 'Strategic Management', fullName: 'Strategic Management & Business Policy' },
    { name: 'Consumer Behavior', fullName: 'Consumer Behavior & Market Insights' },
    { name: 'Security Analysis', fullName: 'Security Analysis & Portfolio Management' },
    { name: 'Industrial Relations', fullName: 'Industrial Relations & Labor Law' },
    { name: 'Summer Internship Project', fullName: 'Summer Internship Project & Report' },
  ],
  'MBA-4th Semester': [
    { name: 'Corporate Governance & Ethics', fullName: 'Corporate Governance, Business Ethics & CSR' },
    { name: 'Entrepreneurship Development', fullName: 'Entrepreneurship & New Venture Planning' },
    { name: 'Digital Marketing & E-Commerce', fullName: 'Digital Marketing & Social Media Strategy' },
    { name: 'Final Project & Viva', fullName: 'Comprehensive Final Project & Viva-Voce' },
  ],

  // ── B.Pharma Subjects ────────────────────────────────────────────
  'BPHARMA-1st Semester': [
    { name: 'Human Anatomy & Physiology I', fullName: 'Human Anatomy and Physiology I (Theory & Practical)' },
    { name: 'Pharmaceutical Analysis I', fullName: 'Pharmaceutical Analysis I' },
    { name: 'Pharmaceutics I', fullName: 'Pharmaceutics I (General Pharmacy)' },
    { name: 'Pharmaceutical Inorganic Chemistry', fullName: 'Pharmaceutical Inorganic Chemistry' },
    { name: 'Communication Skills', fullName: 'Communication Skills' },
    { name: 'Remedial Biology / Math', fullName: 'Remedial Biology / Remedial Mathematics' },
  ],
  'BPHARMA-2nd Semester': [
    { name: 'Human Anatomy & Physiology II', fullName: 'Human Anatomy and Physiology II' },
    { name: 'Pharmaceutical Organic Chemistry I', fullName: 'Pharmaceutical Organic Chemistry I' },
    { name: 'Biochemistry', fullName: 'Biochemistry & Biomolecules' },
    { name: 'Pathophysiology', fullName: 'Pathophysiology of Common Diseases' },
    { name: 'Computer Applications in Pharmacy', fullName: 'Computer Applications in Pharmacy' },
    { name: 'Environmental Sciences', fullName: 'Environmental Sciences' },
  ],
  'BPHARMA-3rd Semester': [
    { name: 'Pharmaceutical Organic Chemistry II', fullName: 'Pharmaceutical Organic Chemistry II' },
    { name: 'Physical Pharmaceutics I', fullName: 'Physical Pharmaceutics I' },
    { name: 'Pharmaceutical Microbiology', fullName: 'Pharmaceutical Microbiology' },
    { name: 'Pharmaceutical Engineering', fullName: 'Pharmaceutical Engineering' },
  ],
  'BPHARMA-4th Semester': [
    { name: 'Pharmaceutical Organic Chemistry III', fullName: 'Pharmaceutical Organic Chemistry III' },
    { name: 'Medicinal Chemistry I', fullName: 'Medicinal Chemistry I' },
    { name: 'Physical Pharmaceutics II', fullName: 'Physical Pharmaceutics II' },
    { name: 'Pharmacology I', fullName: 'Pharmacology I' },
    { name: 'Pharmacognosy & Phytochemistry I', fullName: 'Pharmacognosy and Phytochemistry I' },
  ],
  'BPHARMA-5th Semester': [
    { name: 'Medicinal Chemistry II', fullName: 'Medicinal Chemistry II' },
    { name: 'Industrial Pharmacy I', fullName: 'Industrial Pharmacy I' },
    { name: 'Pharmacology II', fullName: 'Pharmacology II' },
    { name: 'Pharmacognosy & Phytochemistry II', fullName: 'Pharmacognosy and Phytochemistry II' },
    { name: 'Pharmaceutical Jurisprudence', fullName: 'Pharmaceutical Jurisprudence & Drug Laws' },
  ],
  'BPHARMA-6th Semester': [
    { name: 'Medicinal Chemistry III', fullName: 'Medicinal Chemistry III' },
    { name: 'Pharmacology III', fullName: 'Pharmacology III' },
    { name: 'Herbal Drug Technology', fullName: 'Herbal Drug Technology' },
    { name: 'Biopharmaceutics & Pharmacokinetics', fullName: 'Biopharmaceutics & Pharmacokinetics' },
    { name: 'Pharmaceutical Biotechnology', fullName: 'Pharmaceutical Biotechnology' },
    { name: 'Quality Assurance', fullName: 'Quality Assurance & GMP Guidelines' },
  ],
  'BPHARMA-7th Semester': [
    { name: 'Instrumental Methods of Analysis', fullName: 'Instrumental Methods of Chemical Analysis' },
    { name: 'Industrial Pharmacy II', fullName: 'Industrial Pharmacy II' },
    { name: 'Pharmacy Practice', fullName: 'Pharmacy Practice & Hospital Pharmacy' },
    { name: 'Novel Drug Delivery System', fullName: 'Novel Drug Delivery System (NDDS)' },
  ],
  'BPHARMA-8th Semester': [
    { name: 'Biostatistics & Research Methodology', fullName: 'Biostatistics and Research Methodology' },
    { name: 'Social & Preventive Pharmacy', fullName: 'Social and Preventive Pharmacy' },
    { name: 'Pharma Marketing Management', fullName: 'Pharma Marketing Management' },
    { name: 'Regulatory Science', fullName: 'Pharmaceutical Regulatory Science' },
    { name: 'Pharmacovigilance', fullName: 'Pharmacovigilance & Drug Safety' },
    { name: 'Project Work', fullName: 'Pharmaceutical Final Year Project Work' },
  ],
};

// ── Helper functions ─────────────────────────────────────────────

/** Get subjects for a given category, branch, and semester.
 *  Automatically includes PYQs and Assignments at the end. */
export function getSubjects(
  category: string,
  semester: string,
  branch?: string
): SubjectInfo[] {
  let baseSubjects: SubjectInfo[] = [];

  if (category === 'btech') {
    // First check branch-specific subjects
    const branchKey = `${branch}-${semester}`;
    if (SUBJECTS[branchKey]) {
      baseSubjects = SUBJECTS[branchKey];
    } else if (branch === 'IT' || branch === 'CSE-AIML') {
      // Fallback for IT & CSE-AIML to CSE syllabus
      const cseKey = `CSE-${semester}`;
      if (SUBJECTS[cseKey]) baseSubjects = SUBJECTS[cseKey];
    }

    // Fallback: 1st year is common
    if (baseSubjects.length === 0) {
      const allKey = `ALL-${semester}`;
      if (SUBJECTS[allKey]) {
        baseSubjects = SUBJECTS[allKey];
      } else if (
        semester.includes('1st') ||
        semester.includes('2nd') ||
        semester.toLowerCase().includes('first')
      ) {
        baseSubjects = BTECH_FIRST_YEAR_SUBJECTS;
      }
    }
  } else if (category === 'bsms') {
    if (semester.includes('1st') || semester.includes('2nd') || semester.toLowerCase().includes('first')) {
      baseSubjects = BTECH_FIRST_YEAR_SUBJECTS;
    } else {
      const cleanSem = semester.replace(/^BSMS-/, '');
      const key = `BSMS-${cleanSem}`;
      if (SUBJECTS[key]) baseSubjects = SUBJECTS[key];
    }
  } else if (category === 'bpharma') {
    const cleanSem = semester.replace(/^BPHARMA-/, '');
    const key = `BPHARMA-${cleanSem}`;
    if (SUBJECTS[key]) baseSubjects = SUBJECTS[key];
  } else {
    // MBA/BBA
    const cleanSem = semester.replace(new RegExp(`^${category.toUpperCase()}-`, 'i'), '');
    const key = `${category.toUpperCase()}-${cleanSem}`;
    if (SUBJECTS[key]) {
      baseSubjects = SUBJECTS[key];
    } else if (SUBJECTS[`${category.toUpperCase()}-${semester}`]) {
      baseSubjects = SUBJECTS[`${category.toUpperCase()}-${semester}`];
    }
  }

  // Fetch custom subjects added dynamically by Owner
  const custom = typeof window !== 'undefined' ? getCustomSubjectsForContext(category, semester, branch) : [];
  const combined = [...baseSubjects, ...custom];

  if (combined.length === 0) return [];

  // Filter out any subjects deleted by Owner
  const notDeleted = typeof window !== 'undefined'
    ? combined.filter(sub => !isSubjectDeleted(sub.name, category, semester, branch))
    : combined;

  // Apply renamed subjects map
  const renamedMap = typeof window !== 'undefined' ? getRenamedSubjectsMap() : {};
  const mapped = notDeleted.map(sub => {
    if (renamedMap[sub.name]) {
      return { ...sub, name: renamedMap[sub.name], fullName: renamedMap[sub.name] };
    }
    return sub;
  });

  // Deduplicate by name
  const uniqueMap = new Map<string, SubjectInfo>();
  mapped.forEach(s => uniqueMap.set(s.name, s));

  // Append PYQs and Assignments as subject-level options
  SPECIAL_SECTIONS.forEach(sp => {
    if (!uniqueMap.has(sp.name)) uniqueMap.set(sp.name, sp);
  });

  return Array.from(uniqueMap.values());
}

/** Get subjects WITHOUT special sections (for display purposes) */
export function getSubjectsOnly(
  category: string,
  semester: string,
  branch?: string
): SubjectInfo[] {
  let list: SubjectInfo[] = [];
  if (category === 'btech') {
    const branchKey = `${branch}-${semester}`;
    if (SUBJECTS[branchKey]) list = SUBJECTS[branchKey];
    else if (branch === 'IT' || branch === 'CSE-AIML') {
      const cseKey = `CSE-${semester}`;
      if (SUBJECTS[cseKey]) list = SUBJECTS[cseKey];
    } else {
      const allKey = `ALL-${semester}`;
      if (SUBJECTS[allKey]) list = SUBJECTS[allKey];
    }
  } else if (category === 'bsms') {
    const cleanSem = semester.replace(/^BSMS-/, '');
    list = SUBJECTS[`BSMS-${cleanSem}`] || [];
  } else if (category === 'bpharma') {
    const cleanSem = semester.replace(/^BPHARMA-/, '');
    list = SUBJECTS[`BPHARMA-${cleanSem}`] || [];
  } else {
    const cleanSem = semester.replace(new RegExp(`^${category.toUpperCase()}-`, 'i'), '');
    const key = `${category.toUpperCase()}-${cleanSem}`;
    list = SUBJECTS[key] || SUBJECTS[`${category.toUpperCase()}-${semester}`] || [];
  }

  const custom = typeof window !== 'undefined' ? getCustomSubjectsForContext(category, semester, branch) : [];
  const combined = [...list, ...custom];

  if (typeof window !== 'undefined') {
    const renamedMap = getRenamedSubjectsMap();
    const uniqueMap = new Map<string, SubjectInfo>();
    combined
      .filter(sub => !isSubjectDeleted(sub.name, category, semester, branch))
      .map(sub => renamedMap[sub.name] ? { ...sub, name: renamedMap[sub.name], fullName: renamedMap[sub.name] } : sub)
      .forEach(sub => uniqueMap.set(sub.name.toLowerCase(), sub));
    return Array.from(uniqueMap.values());
  }
  return combined;
}

/** Export flat catalog entries for cross-branch duplicate subject detection */
export function getAllCatalogSubjectEntries(): Array<{ semester: string; name: string; fullName: string }> {
  const entries: Array<{ semester: string; name: string; fullName: string }> = [];
  Object.entries(SUBJECTS).forEach(([semKey, list]) => {
    list.forEach((item) => {
      if (item.type === 'pyqs' || item.type === 'assignments') return;
      entries.push({ semester: semKey, name: item.name, fullName: item.fullName });
    });
  });
  return entries;
}

/** Get semesters for a given category and year */
export function getSemesters(category: string, year?: string): string[] {
  if (category === 'btech' && year) {
    const y = BTECH_YEARS.find(y => y.id === year);
    return y ? y.semesters : [];
  }
  if (category === 'bsms') {
    if (year) {
      const y = BSMS_YEARS.find(y => y.id === year);
      return y ? y.semesters : [];
    }
    return ['1st Semester', '2nd Semester', '3rd Semester', '4th Semester', '5th Semester', '6th Semester', '7th Semester', '8th Semester', '9th Semester', '10th Semester'];
  }
  if (category === 'bpharma') {
    if (year) {
      const y = BPHARMA_YEARS.find(y => y.id === year);
      return y ? y.semesters : [];
    }
    return ['1st Semester', '2nd Semester', '3rd Semester', '4th Semester', '5th Semester', '6th Semester', '7th Semester', '8th Semester'];
  }
  if (category === 'mba') {
    if (year) {
      const y = MBA_YEARS.find(y => y.id === year);
      return y ? y.semesters : [];
    }
    return ['1st Semester', '2nd Semester', '3rd Semester', '4th Semester'];
  }
  if (category === 'bba') {
    if (year) {
      const y = BBA_YEARS.find(y => y.id === year);
      return y ? y.semesters : [];
    }
    return ['1st Semester', '2nd Semester', '3rd Semester', '4th Semester', '5th Semester', '6th Semester'];
  }
  return [];
}

/** Get year for a given BTech semester */
export function getYearForSemester(semester: string): string | undefined {
  for (const y of BTECH_YEARS) {
    if (y.semesters.includes(semester)) return y.id;
  }
  return undefined;
}

// Added CSE-AIML branch definition

// Paint Technology (PT) official HBTU course structure

// Plastic Technology (PL) official HBTU course structure

// Biotechnology (BT) official HBTU course structure

// Exported BTECH_BRANCHES helper for upload dropdown

// Course structure validated for production build
// Reviewed: academic catalog & interface consistency check (v2.0.118)
