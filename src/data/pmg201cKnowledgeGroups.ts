import type { Question } from '../utils/quizParser';

export interface Pmg201cKnowledgeGroup {
  id: string;
  number: number;
  title: string;
  summary: string;
  questionIds: readonly number[];
}

// IDs follow sampleQuizPMG201cBaKhi.ts and cover all 332 questions exactly once.
const PMG201C_QUESTION_IDS_BY_GROUP: Record<string, readonly number[]> = {
  '1': [14, 17, 19, 20, 27, 28, 29, 30, 34, 43, 56, 75, 88, 98, 125, 135, 136, 142, 144, 157, 176, 177, 178, 184, 197, 206, 233, 237, 239, 241, 242, 246, 251, 255, 264, 290, 316, 318, 319],
  '2': [5, 16, 47, 57, 82, 86, 100, 104, 127, 131, 141, 155, 156, 159, 181, 191, 194, 199, 202, 205, 262, 263, 314, 327],
  '3': [1, 6, 7, 8, 25, 37, 46, 50, 51, 55, 66, 70, 79, 81, 90, 91, 101, 137, 185, 189, 209, 216, 219, 221, 226, 235, 236, 243, 250, 252, 253, 275, 276, 277, 291, 298, 299, 302, 312, 326, 332],
  '4': [2, 3, 18, 26, 31, 38, 39, 45, 49, 53, 58, 59, 72, 73, 74, 77, 85, 93, 95, 106, 120, 121, 168, 175, 196, 203, 204, 214, 218, 225, 248, 260, 261, 267, 268, 269, 278, 279, 289, 301, 307, 329],
  '5': [10, 11, 12, 15, 22, 23, 40, 44, 52, 54, 60, 63, 67, 68, 69, 78, 83, 96, 117, 118, 129, 132, 133, 134, 138, 140, 152, 153, 154, 163, 183, 187, 200, 212, 215, 220, 224, 234, 238, 240, 254, 256, 258, 280, 281, 292, 305, 308, 311, 315, 320, 330, 331],
  '6': [32, 33, 62, 76, 80, 103, 115, 122, 169, 173, 174, 195, 231, 232, 270, 282, 297, 306, 309],
  '7': [4, 41, 42, 71, 84, 89, 92, 94, 102, 109, 111, 112, 113, 128, 139, 148, 149, 151, 165, 182, 188, 192, 198, 201, 207, 208, 244, 287, 293, 296],
  '8': [9, 21, 35, 36, 61, 87, 97, 107, 108, 110, 124, 143, 162, 170, 179, 180, 210, 211, 213, 245, 259, 271, 272, 283, 286, 300, 321, 322],
  '9': [13, 64, 65, 99, 116, 119, 123, 146, 160, 166, 167, 171, 172, 193, 217, 222, 228, 247, 249, 257, 274, 285, 288, 294, 303, 313, 325],
  '10': [24, 48, 105, 114, 126, 130, 145, 147, 150, 158, 161, 164, 186, 190, 223, 227, 229, 230, 265, 266, 273, 284, 295, 304, 310, 317, 323, 324, 328],
};

export const PMG201C_KNOWLEDGE_GROUPS: Pmg201cKnowledgeGroup[] = [
  {
    id: '1',
    number: 1,
    title: "Tổng quan Quản lý Dự án, Vòng đời & Cơ cấu Tổ chức",
    summary: "Khái niệm dự án, Triple Constraint, 5 nhóm quy trình (Process Groups), 10 vùng kiến thức PMBOK, cơ cấu tổ chức (Functional / Matrix / Projectized), PMO, Agile/Adaptive và vai trò PM.",
    questionIds: PMG201C_QUESTION_IDS_BY_GROUP['1'],
  },
  {
    id: '2',
    number: 2,
    title: "Khởi tạo (Project Charter), Tích hợp, Thay đổi & Đóng dự án",
    summary: "Project Charter, Business Case, Project Management Plan, Baseline, giả định & ràng buộc (Assumptions/Constraints), kiểm soát thay đổi (Change Control / CCB) và đúc kết Lessons Learned.",
    questionIds: PMG201C_QUESTION_IDS_BY_GROUP['2'],
  },
  {
    id: '3',
    number: 3,
    title: "Quản lý Phạm vi Dự án (Scope) & Cấu trúc WBS",
    summary: "Thu thập yêu cầu, Scope Statement, hạng mục loại trừ (Exclusions), phân rã WBS, Work Package, Scope Baseline, Validate/Control Scope và phòng chống Scope Creep / Gold Plating.",
    questionIds: PMG201C_QUESTION_IDS_BY_GROUP['3'],
  },
  {
    id: '4',
    number: 4,
    title: "Quản lý Tiến độ, Sơ đồ mạng & Đường găng (CPM / PERT)",
    summary: "Phụ thuộc công việc (FS/SS/FF/SF, Mandatory/Discretionary/External), sơ đồ mạng, Đường găng (Critical Path), Float/Slack, Forward/Backward Pass, ước lượng PERT 3 điểm, Crashing & Fast Tracking (gồm 2 câu sơ đồ/bảng).",
    questionIds: PMG201C_QUESTION_IDS_BY_GROUP['4'],
  },
  {
    id: '5',
    number: 5,
    title: "Quản lý Chi phí, Ước lượng & Earned Value Management (EVM)",
    summary: "Ước lượng Analogous / Parametric / Bottom-up / Top-down / ROM, phân loại chi phí (Fixed/Variable, Direct/Indirect), Cost Baseline và tính chỉ số EVM: PV, EV, AC, BAC, CV, SV, CPI, SPI, EAC (gồm 5 câu bảng Fence & DMAIC).",
    questionIds: PMG201C_QUESTION_IDS_BY_GROUP['5'],
  },
  {
    id: '6',
    number: 6,
    title: "Quản lý Chất lượng Dự án (Quality Management)",
    summary: "Product Quality vs Project Quality, Quality Assurance (QA) vs Quality Control (QC), Prevention over Inspection, Continuous Improvement, Process Improvement Plan và vai trò của PM trong kiểm soát chất lượng.",
    questionIds: PMG201C_QUESTION_IDS_BY_GROUP['6'],
  },
  {
    id: '7',
    number: 7,
    title: "Quản lý Nguồn lực, Nhóm, Lãnh đạo & Xung đột (Resources & Team)",
    summary: "Ma trận trách nhiệm RAM/RACI, khái niệm nguồn lực & thẩm quyền (Authority), phát triển nhóm (Tuckman), quản lý xung đột (Healthy vs Unhealthy conflict, Collaborating/Compromising), lãnh đạo và tạo động lực.",
    questionIds: PMG201C_QUESTION_IDS_BY_GROUP['7'],
  },
  {
    id: '8',
    number: 8,
    title: "Quản lý Giao tiếp & Báo cáo Dự án (Communications)",
    summary: "Kế hoạch giao tiếp, chiều giao tiếp (Downward / Upward / Lateral), phương thức Interactive / Push / Pull, kênh giao tiếp, lựa chọn hình thức trao đổi và các loại báo cáo (Status / Progress / Forecasting).",
    questionIds: PMG201C_QUESTION_IDS_BY_GROUP['8'],
  },
  {
    id: '9',
    number: 9,
    title: "Quản lý Các bên liên quan (Stakeholder Management)",
    summary: "Nhận diện Stakeholder, Stakeholder Register, ma trận Power–Interest Grid, chiến lược xử lý các bên liên quan khó tính / chống đối và quản trị kỳ vọng của Sponsor & khách hàng.",
    questionIds: PMG201C_QUESTION_IDS_BY_GROUP['9'],
  },
  {
    id: '10',
    number: 10,
    title: "Quản lý Rủi ro Dự án & Cây quyết định EMV (Risk Management)",
    summary: "Rủi ro tích cực/tiêu cực (Opportunity/Threat), Risk Register, RBS, phân tích SWOT, quỹ dự phòng (Contingency/Management Reserve), chiến lược ứng phó rủi ro (Avoid/Mitigate/Transfer/Accept/Enhance) và tính EMV cây quyết định.",
    questionIds: PMG201C_QUESTION_IDS_BY_GROUP['10'],
  },
];

const QUESTION_GROUP_IDS = new Map<number, string>(
  PMG201C_KNOWLEDGE_GROUPS.flatMap((group) =>
    group.questionIds.map((id) => [id, group.id] as const)
  )
);

export function getPmg201cKnowledgeGroupId(question: Question): string {
  return QUESTION_GROUP_IDS.get(question.id) ?? '1';
}

export function getPmg201cQuestionsForGroup(questions: Question[], groupId: string): Question[] {
  if (!PMG201C_KNOWLEDGE_GROUPS.some((group) => group.id === groupId)) return [];
  return questions.filter((question) => getPmg201cKnowledgeGroupId(question) === groupId);
}
