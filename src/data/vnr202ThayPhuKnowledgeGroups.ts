import type { Question } from '../utils/quizParser';
import type { Vnr202KnowledgeGroup } from './vnr202KnowledgeGroups';

// IDs follow sampleQuizVNR202ThayPhu.ts and cover all 453 unique questions exactly once.
const VNR202_THAY_PHU_QUESTION_IDS_BY_GROUP: Record<string, readonly number[]> = {
  '1': [15, 28, 44, 46, 59, 65, 75, 76, 84, 88, 94, 96, 102, 113, 118, 134, 147, 154, 160, 172, 194, 195, 220, 235, 238, 239, 240, 243, 244, 245, 246, 247, 253, 255, 256, 257, 306, 314, 322, 323, 324, 344, 355, 387, 388, 398, 400, 404, 406, 407, 408, 410, 412, 426, 442],
  '2': [1, 2, 3, 16, 23, 30, 39, 40, 41, 49, 56, 58, 63, 66, 71, 72, 73, 78, 79, 82, 105, 110, 114, 117, 119, 121, 122, 129, 133, 140, 143, 150, 156, 163, 165, 169, 170, 171, 177, 181, 184, 187, 190, 200, 201, 202, 205, 207, 209, 215, 216, 217, 219, 222, 224, 225, 226, 227, 228, 229, 230, 231, 232, 233, 234, 248, 250, 251, 254, 265, 271, 329, 332, 339, 343, 346, 350, 363, 365, 372, 375, 390, 401, 402, 403, 423, 433, 446],
  '3': [9, 12, 18, 19, 20, 25, 29, 31, 36, 60, 61, 67, 85, 87, 93, 109, 112, 116, 125, 132, 136, 139, 141, 145, 155, 162, 174, 175, 180, 182, 191, 197, 198, 206, 213, 214, 236, 237, 259, 260, 261, 262, 263, 264, 266, 267, 269, 270, 272, 273, 274, 275, 276, 277, 280, 325, 330, 333, 340, 348, 362, 364, 366, 371, 374, 382, 409, 420, 441, 448],
  '4': [4, 8, 10, 24, 33, 35, 38, 48, 50, 51, 52, 54, 62, 64, 68, 81, 83, 91, 95, 99, 101, 124, 126, 144, 168, 176, 189, 196, 204, 258, 278, 286, 313, 316, 318, 327, 331, 337, 341, 347, 349, 352, 353, 354, 359, 368, 369, 370, 386, 389, 391, 394, 395, 399, 414, 417, 418, 421, 434, 435],
  '5': [45, 69, 86, 97, 98, 111, 146, 185, 186, 212, 309, 335, 357, 380, 384, 415, 424, 432],
  '6': [55, 70, 74, 89, 90, 108, 123, 127, 135, 157, 161, 167, 178, 208, 218, 221, 281, 284, 295, 298, 300, 301, 305, 310, 311, 315, 319, 336, 338, 345, 351, 356, 367, 379, 385, 396, 419, 422],
  '7': [11, 13, 21, 26, 42, 57, 103, 106, 131, 138, 152, 166, 179, 188, 193, 288, 289, 290, 292, 294, 296, 303, 312, 317, 320, 321, 373, 376, 377, 378, 383, 427, 440, 447],
  '8': [5, 6, 7, 14, 17, 22, 27, 32, 34, 37, 43, 47, 53, 77, 80, 92, 100, 104, 107, 115, 120, 128, 130, 137, 142, 148, 149, 151, 153, 158, 159, 164, 173, 183, 192, 199, 203, 210, 211, 223, 241, 242, 249, 252, 268, 279, 282, 283, 285, 287, 291, 293, 297, 299, 302, 304, 307, 308, 326, 328, 334, 342, 358, 360, 361, 381, 392, 393, 397, 405, 411, 413, 416, 425, 428, 429, 430, 431, 436, 437, 438, 439, 443, 444, 445, 449, 450, 451, 452, 453],
};

export const VNR202_THAY_PHU_KNOWLEDGE_GROUPS: Vnr202KnowledgeGroup[] = [
  {
    id: '1',
    number: 1,
    title: "Sự ra đời của Đảng & Cương lĩnh đầu tiên (1858 - 1930)",
    summary: "Bối cảnh lịch sử, phong trào yêu nước, Nguyễn Ái Quốc chuẩn bị về tư tưởng - chính trị - tổ chức, Hội nghị thành lập Đảng 2/1930 và Cương lĩnh chính trị đầu tiên.",
    questionIds: VNR202_THAY_PHU_QUESTION_IDS_BY_GROUP['1'],
  },
  {
    id: '2',
    number: 2,
    title: "Đấu tranh giành chính quyền (1930 - 1945)",
    summary: "Cao trào 1930-1931, Luận cương 10/1930, phong trào dân chủ 1936-1939, chuyển hướng chiến lược 1939-1941, Mặt trận Việt Minh và Cách mạng Tháng Tám 1945.",
    questionIds: VNR202_THAY_PHU_QUESTION_IDS_BY_GROUP['2'],
  },
  {
    id: '3',
    number: 3,
    title: "Xây dựng & bảo vệ chính quyền, Kháng chiến chống Pháp (1945 - 1954)",
    summary: "Chỉ thị Kháng chiến kiến quốc, đường lối kháng chiến toàn dân - toàn diện - trường kỳ, Đại hội II (1951), chiến dịch Điện Biên Phủ và Hiệp định Giơ-ne-vơ 1954.",
    questionIds: VNR202_THAY_PHU_QUESTION_IDS_BY_GROUP['3'],
  },
  {
    id: '4',
    number: 4,
    title: "Kháng chiến chống Mỹ, cứu nước & Xây dựng CNXH ở miền Bắc (1954 - 1975)",
    summary: "Nghị quyết Trung ương 15, phong trào Đồng Khởi, Đại hội III (1960), đánh bại các chiến lược chiến tranh của Mỹ, Hiệp định Paris 1973 và Đại thắng mùa Xuân 1975.",
    questionIds: VNR202_THAY_PHU_QUESTION_IDS_BY_GROUP['4'],
  },
  {
    id: '5',
    number: 5,
    title: "Cả nước quá độ lên CNXH & Bước đầu tìm tòi đổi mới (1975 - 1986)",
    summary: "Hoàn thành thống nhất đất nước về mặt nhà nước, Đại hội IV (1976), Đại hội V (1982), các bước đột phá đổi mới kinh tế (Chỉ thị 100, Nghị quyết TW 8 khóa V).",
    questionIds: VNR202_THAY_PHU_QUESTION_IDS_BY_GROUP['5'],
  },
  {
    id: '6',
    number: 6,
    title: "Khởi xướng & Đẩy mạnh công cuộc Đổi mới, CNH-HĐH (1986 - 2006)",
    summary: "Đại hội VI (1986), Đại hội VII & Cương lĩnh 1991, Đại hội VIII (1996), Đại hội IX (2001) và quá trình chuyển sang kinh tế thị trường định hướng XHCN.",
    questionIds: VNR202_THAY_PHU_QUESTION_IDS_BY_GROUP['6'],
  },
  {
    id: '7',
    number: 7,
    title: "Hội nhập quốc tế sâu rộng & Phát triển toàn diện (2006 - nay)",
    summary: "Đại hội X (2006), Cương lĩnh bổ sung phát triển 2011 (Đại hội XI), Đại hội XII (2016), Đại hội XIII (2021), hội nhập WTO và các chiến lược phát triển mới.",
    questionIds: VNR202_THAY_PHU_QUESTION_IDS_BY_GROUP['7'],
  },
  {
    id: '8',
    number: 8,
    title: "Xây dựng Đảng, Nhà nước pháp quyền, Văn hóa, Đối ngoại & Khoa học LSĐ",
    summary: "Hệ thống chính trị, xây dựng và chỉnh đốn Đảng, chính sách văn hóa - xã hội, đối ngoại thời kỳ đổi mới, đối tượng, chức năng, nhiệm vụ và phương pháp nghiên cứu Lịch sử Đảng.",
    questionIds: VNR202_THAY_PHU_QUESTION_IDS_BY_GROUP['8'],
  },
];

const QUESTION_GROUP_IDS = new Map<number, string>(
  VNR202_THAY_PHU_KNOWLEDGE_GROUPS.flatMap((group) =>
    group.questionIds.map((id) => [id, group.id] as const)
  )
);

export function getVnr202ThayPhuKnowledgeGroupId(question: Question): string {
  return QUESTION_GROUP_IDS.get(question.id) ?? '8';
}

export function getVnr202ThayPhuQuestionsForGroup(questions: Question[], groupId: string): Question[] {
  if (!VNR202_THAY_PHU_KNOWLEDGE_GROUPS.some((group) => group.id === groupId)) return [];
  return questions.filter((question) => getVnr202ThayPhuKnowledgeGroupId(question) === groupId);
}
