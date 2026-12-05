import type { Question } from '../utils/quizParser';
import { BRA301_QUESTION_IDS, BRA301_QUESTION_IDS_BY_GROUP } from './bra301QuestionIds';

export { BRA301_QUESTION_IDS };

export interface Bra301KnowledgeGroup {
  id: string;
  number: number;
  title: string;
  summary: string;
  questionIds: readonly number[];
}

export const BRA301_KNOWLEDGE_GROUPS: Bra301KnowledgeGroup[] = [
  {
    id: '1',
    number: 1,
    title: "Tổng quan & giá trị thương hiệu",
    summary: "Khái niệm và vai trò của thương hiệu; phân biệt thương hiệu với sản phẩm và các định nghĩa nền tảng.",
    questionIds: BRA301_QUESTION_IDS_BY_GROUP['1'],
  },
  {
    id: '2',
    number: 2,
    title: "CBBE: nhận biết, hình ảnh & lòng trung thành",
    summary: "Customer-Based Brand Equity, nhận biết, liên tưởng, hình ảnh, tính cách, cảm xúc, đánh giá và cộng hưởng thương hiệu.",
    questionIds: BRA301_QUESTION_IDS_BY_GROUP['2'],
  },
  {
    id: '3',
    number: 3,
    title: "Định vị, phân khúc & thị trường toàn cầu",
    summary: "Định vị cạnh tranh, phân khúc khách hàng, thích nghi theo vùng và chiến lược thương hiệu toàn cầu.",
    questionIds: BRA301_QUESTION_IDS_BY_GROUP['3'],
  },
  {
    id: '4',
    number: 4,
    title: "Yếu tố thương hiệu, tên gọi & nhận diện",
    summary: "Đặt tên và lựa chọn logo, biểu tượng, slogan, nhân vật, bao bì, URL và các yếu tố nhận diện.",
    questionIds: BRA301_QUESTION_IDS_BY_GROUP['4'],
  },
  {
    id: '5',
    number: 5,
    title: "Truyền thông, trải nghiệm & thương hiệu số",
    summary: "IMC, quảng cáo, khuyến mãi, nội dung, truyền thông số, quan hệ khách hàng và trải nghiệm thương hiệu.",
    questionIds: BRA301_QUESTION_IDS_BY_GROUP['5'],
  },
  {
    id: '6',
    number: 6,
    title: "Kiến trúc, danh mục & phát triển thương hiệu",
    summary: "Brand architecture, danh mục, thương hiệu con, mở rộng, di chuyển, tái định vị và làm mới thương hiệu.",
    questionIds: BRA301_QUESTION_IDS_BY_GROUP['6'],
  },
  {
    id: '7',
    number: 7,
    title: "Liên tưởng thứ cấp & hợp tác thương hiệu",
    summary: "Co-branding, cấp phép, người nổi tiếng, xuất xứ địa lý, nhà bán lẻ, kênh phân phối và đối tác.",
    questionIds: BRA301_QUESTION_IDS_BY_GROUP['7'],
  },
  {
    id: '8',
    number: 8,
    title: "Nghiên cứu & phương pháp phân tích",
    summary: "Nghiên cứu định tính/định lượng, phương pháp so sánh, conjoint, projective, free association và thử nghiệm.",
    questionIds: BRA301_QUESTION_IDS_BY_GROUP['8'],
  },
  {
    id: '9',
    number: 9,
    title: "Kiểm toán, theo dõi & định giá thương hiệu",
    summary: "Brand audit, inventory, tracking, brand value chain, valuation, ROMI và hệ thống quản trị giá trị thương hiệu.",
    questionIds: BRA301_QUESTION_IDS_BY_GROUP['9'],
  },
  {
    id: '10',
    number: 10,
    title: "Khách hàng, sản phẩm & hiệu quả thị trường",
    summary: "Hành vi mua, lợi ích, rủi ro, giá, mức ý nghĩa của sản phẩm và kết quả thị trường.",
    questionIds: BRA301_QUESTION_IDS_BY_GROUP['10'],
  },
  {
    id: '11',
    number: 11,
    title: "Quản trị & điều hành thương hiệu",
    summary: "Lập kế hoạch, trách nhiệm tổ chức, uy tín, khả năng chống chịu và quản trị thương hiệu.",
    questionIds: BRA301_QUESTION_IDS_BY_GROUP['11'],
  },
  {
    id: '12',
    number: 12,
    title: "Câu hỏi mới (Update 23.11)",
    summary: "20 câu hỏi mới cập nhật ngày 23/11 từ bộ BRA301 Chubendan (Private Label, Value Pricing, Brand Recognition, POD, Line Extension, Brand Value Chain, Ambush Marketing, Holistic Methods, IMC, ZMET...).",
    questionIds: BRA301_QUESTION_IDS_BY_GROUP['12'],
  },
];

const QUESTION_GROUP_IDS = new Map<number, string>(
  BRA301_KNOWLEDGE_GROUPS.flatMap((group) =>
    group.questionIds.map((id) => [id, group.id] as const)
  )
);

export function getBra301KnowledgeGroupId(question: Question): string {
  return QUESTION_GROUP_IDS.get(question.id) ?? '';
}

export function getBra301QuestionsForGroup(questions: Question[], groupId: string): Question[] {
  if (!BRA301_KNOWLEDGE_GROUPS.some((group) => group.id === groupId)) return [];
  return questions.filter((question) => getBra301KnowledgeGroupId(question) === groupId);
}
