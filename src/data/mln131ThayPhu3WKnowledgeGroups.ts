import type { Question } from '../utils/quizParser';
import type { Mln131KnowledgeGroup } from './mln131KnowledgeGroups';

// IDs follow sampleQuizMLN131ThayPhu3W.ts and cover all 452 unique questions exactly once.
const MLN131_THAY_PHU_3W_QUESTION_IDS_BY_GROUP: Record<string, readonly number[]> = {
  '1': [37, 46, 47, 122, 123, 124, 125, 126, 127, 140, 164, 179, 187, 209, 215, 225, 227, 233, 242, 244, 268, 269, 277, 281, 300, 301, 302, 303, 308, 311, 312, 315, 316, 317, 323, 345, 369, 391, 399, 416, 427, 428, 445, 452],
  '2': [1, 8, 9, 11, 17, 18, 20, 44, 45, 50, 73, 77, 85, 88, 97, 139, 141, 142, 143, 144, 145, 146, 171, 183, 184, 189, 196, 203, 206, 207, 213, 218, 240, 253, 263, 265, 266, 274, 287, 292, 334, 335, 336, 346, 350, 352, 353, 354, 355, 363, 371, 382, 384, 387, 398, 410, 414, 415, 421, 424, 430, 431, 435, 444, 446],
  '3': [22, 24, 25, 32, 35, 36, 62, 64, 67, 71, 75, 82, 128, 147, 148, 149, 150, 152, 154, 168, 178, 180, 181, 194, 197, 200, 205, 211, 219, 232, 241, 247, 248, 251, 255, 264, 267, 272, 282, 285, 298, 307, 310, 313, 324, 326, 333, 342, 348, 351, 361, 364, 366, 375, 376, 379, 385, 395, 400, 402, 408, 411, 429, 434, 436, 440, 441, 443, 449],
  '4': [4, 6, 7, 10, 13, 19, 27, 42, 48, 54, 57, 60, 70, 80, 91, 104, 105, 106, 107, 110, 111, 112, 113, 138, 153, 160, 165, 166, 185, 188, 193, 199, 201, 208, 216, 235, 237, 245, 246, 249, 250, 252, 256, 260, 261, 276, 280, 293, 294, 299, 330, 341, 359, 360, 362, 377, 378, 386, 388, 389, 393, 396, 401, 405, 406, 407, 417, 423, 438, 442, 451],
  '5': [3, 12, 16, 21, 23, 26, 29, 38, 59, 69, 76, 78, 83, 86, 108, 109, 129, 130, 131, 132, 133, 134, 135, 155, 161, 172, 182, 186, 191, 195, 217, 221, 222, 224, 228, 234, 254, 278, 283, 284, 288, 295, 296, 304, 305, 306, 319, 320, 325, 337, 343, 370, 381, 390, 404, 409, 412, 418, 420, 425, 426, 439, 447],
  '6': [2, 5, 14, 28, 30, 31, 33, 40, 41, 43, 49, 51, 53, 56, 61, 63, 65, 68, 72, 74, 81, 84, 94, 95, 96, 98, 99, 100, 101, 102, 103, 136, 137, 151, 157, 158, 159, 163, 169, 177, 190, 192, 202, 204, 212, 214, 220, 226, 231, 238, 243, 262, 275, 289, 314, 328, 340, 347, 349, 357, 358, 368, 372, 373, 374, 383, 392, 394, 397, 403, 419, 432, 448],
  '7': [15, 34, 39, 52, 55, 58, 66, 79, 87, 89, 90, 92, 93, 114, 115, 116, 117, 118, 119, 120, 121, 156, 162, 167, 170, 173, 174, 175, 176, 198, 210, 223, 229, 230, 236, 239, 257, 258, 259, 270, 271, 273, 279, 286, 290, 291, 297, 309, 318, 321, 322, 327, 329, 331, 332, 338, 339, 344, 356, 365, 367, 380, 413, 422, 433, 437, 450],
};

export const MLN131_THAY_PHU_3W_KNOWLEDGE_GROUPS: Mln131KnowledgeGroup[] = [
  {
    id: '1',
    number: 1,
    title: "Nhập môn Chủ nghĩa xã hội khoa học",
    summary: "Sự ra đời, tiền đề KT-XH & lý luận, các giai đoạn phát triển (Mác - Ăngghen - Lênin - Đổi mới), đối tượng, phương pháp và ý nghĩa nghiên cứu CNXHKH.",
    questionIds: MLN131_THAY_PHU_3W_QUESTION_IDS_BY_GROUP['1'],
  },
  {
    id: '2',
    number: 2,
    title: "Sứ mệnh lịch sử của giai cấp công nhân",
    summary: "Khái niệm, đặc điểm, nội dung sứ mệnh lịch sử, điều kiện khách quan - chủ quan, quy luật ra đời Đảng Cộng sản, GCCN hiện nay và GCCN Việt Nam.",
    questionIds: MLN131_THAY_PHU_3W_QUESTION_IDS_BY_GROUP['2'],
  },
  {
    id: '3',
    number: 3,
    title: "Chủ nghĩa xã hội và Thời kỳ quá độ lên CNXH",
    summary: "Hình thái KT-XH cộng sản chủ nghĩa, 6 đặc trưng bản chất của CNXH, tính tất yếu và đặc điểm thời kỳ quá độ, quá độ bỏ qua TBCN, 8 đặc trưng & phương hướng ở Việt Nam.",
    questionIds: MLN131_THAY_PHU_3W_QUESTION_IDS_BY_GROUP['3'],
  },
  {
    id: '4',
    number: 4,
    title: "Dân chủ xã hội chủ nghĩa và Nhà nước xã hội chủ nghĩa",
    summary: "Quan niệm, lịch sử phát triển dân chủ, bản chất dân chủ XHCN, dân chủ trực tiếp/gián tiếp và xây dựng Nhà nước pháp quyền XHCN Việt Nam.",
    questionIds: MLN131_THAY_PHU_3W_QUESTION_IDS_BY_GROUP['4'],
  },
  {
    id: '5',
    number: 5,
    title: "Cơ cấu xã hội - giai cấp và Liên minh giai cấp, tầng lớp",
    summary: "Cơ cấu xã hội - giai cấp trong thời kỳ quá độ, xu hướng biến đổi các giai cấp/tầng lớp ở Việt Nam, tính tất yếu và nội dung liên minh công - nông - trí thức.",
    questionIds: MLN131_THAY_PHU_3W_QUESTION_IDS_BY_GROUP['5'],
  },
  {
    id: '6',
    number: 6,
    title: "Vấn đề Dân tộc và Tôn giáo trong thời kỳ quá độ lên CNXH",
    summary: "Khái niệm dân tộc, 2 xu hướng khách quan, Cương lĩnh dân tộc của Lênin, đặc điểm dân tộc VN; bản chất, nguồn gốc, tính chất, nguyên tắc giải quyết tôn giáo & quan hệ dân tộc - tôn giáo.",
    questionIds: MLN131_THAY_PHU_3W_QUESTION_IDS_BY_GROUP['6'],
  },
  {
    id: '7',
    number: 7,
    title: "Vấn đề Gia đình trong thời kỳ quá độ lên CNXH",
    summary: "Khái niệm, vị trí, 4 chức năng cơ bản của gia đình, cơ sở xây dựng gia đình, chế độ hôn nhân tiến bộ, biến đổi và phương hướng xây dựng gia đình Việt Nam.",
    questionIds: MLN131_THAY_PHU_3W_QUESTION_IDS_BY_GROUP['7'],
  },
];

const QUESTION_GROUP_IDS = new Map<number, string>(
  MLN131_THAY_PHU_3W_KNOWLEDGE_GROUPS.flatMap((group) =>
    group.questionIds.map((id) => [id, group.id] as const)
  )
);

export function getMln131ThayPhu3WKnowledgeGroupId(question: Question): string {
  return QUESTION_GROUP_IDS.get(question.id) ?? '3';
}

export function getMln131ThayPhu3WQuestionsForGroup(questions: Question[], groupId: string): Question[] {
  if (!MLN131_THAY_PHU_3W_KNOWLEDGE_GROUPS.some((group) => group.id === groupId)) return [];
  return questions.filter((question) => getMln131ThayPhu3WKnowledgeGroupId(question) === groupId);
}
