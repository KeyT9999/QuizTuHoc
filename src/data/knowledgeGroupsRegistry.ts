import type { Question } from '../utils/quizParser';

export interface KnowledgeGroupConfig {
  courseLabel: string;
  groups: Array<{ id: string; number: number; title: string; summary: string }>;
  getGroupId: (question: Question) => string;
  filterQuestions: (questions: Question[], groupId: string) => Question[];
}

type KnowledgeGroupLoader = () => Promise<KnowledgeGroupConfig>;

const KNOWLEDGE_GROUP_LOADERS: Record<string, KnowledgeGroupLoader> = {
  mln111_full: () =>
    import('./mln111KnowledgeGroups').then((m) => ({
      courseLabel: 'MLN111',
      groups: m.MLN111_KNOWLEDGE_GROUPS,
      getGroupId: m.getMln111KnowledgeGroupId,
      filterQuestions: m.getMln111QuestionsForGroup,
    })),
  mln122_full: () =>
    import('./mln122KnowledgeGroups').then((m) => ({
      courseLabel: 'MLN122',
      groups: m.MLN122_KNOWLEDGE_GROUPS,
      getGroupId: m.getMln122KnowledgeGroupId,
      filterQuestions: m.getMln122QuestionsForGroup,
    })),
  hcm292_fullsrc: () =>
    import('./hcm202KnowledgeGroups').then((m) => ({
      courseLabel: 'HCM202',
      groups: m.HCM202_KNOWLEDGE_GROUPS,
      getGroupId: m.getHcm202KnowledgeGroupId,
      filterQuestions: m.getHcm202QuestionsForGroup,
    })),
  hcm202_bakhi: () =>
    import('./hcm202KnowledgeGroups').then((m) => ({
      courseLabel: 'HCM202',
      groups: m.HCM202_KNOWLEDGE_GROUPS,
      getGroupId: m.getHcm202KnowledgeGroupId,
      filterQuestions: m.getHcm202QuestionsForGroup,
    })),
  mkt209m_full: () =>
    import('./mkt209mKnowledgeGroups').then((m) => ({
      courseLabel: 'MKT209M',
      groups: m.MKT209M_KNOWLEDGE_GROUPS,
      getGroupId: m.getMkt209mKnowledgeGroupId,
      filterQuestions: m.getMkt209mQuestionsForGroup,
    })),
  mkt301_full: () =>
    import('./mkt301KnowledgeGroups').then((m) => ({
      courseLabel: 'MKT301',
      groups: m.MKT301_KNOWLEDGE_GROUPS,
      getGroupId: m.getMkt301KnowledgeGroupId,
      filterQuestions: m.getMkt301QuestionsForGroup,
    })),
  ccm301_hoc_bao_pass: () =>
    import('./ccm301KnowledgeGroups').then((m) => ({
      courseLabel: 'CCM301',
      groups: m.CCM301_KNOWLEDGE_GROUPS,
      getGroupId: m.getCcm301KnowledgeGroupId,
      filterQuestions: m.getCcm301QuestionsForGroup,
    })),
  bra301_quiz_ba_khi: () =>
    import('./bra301KnowledgeGroups').then((m) => ({
      courseLabel: 'BRA301',
      groups: m.BRA301_KNOWLEDGE_GROUPS,
      getGroupId: m.getBra301KnowledgeGroupId,
      filterQuestions: m.getBra301QuestionsForGroup,
    })),
  evn301_quiz_ba_khi: () =>
    import('./evn301KnowledgeGroups').then((m) => ({
      courseLabel: 'EVN301',
      groups: m.EVN301_KNOWLEDGE_GROUPS,
      getGroupId: m.getEvn301KnowledgeGroupId,
      filterQuestions: m.getEvn301QuestionsForGroup,
    })),
  vnc_quiz_ba_khi: () =>
    import('./vncKnowledgeGroups').then((m) => ({
      courseLabel: 'VNC',
      groups: m.VNC_KNOWLEDGE_GROUPS,
      getGroupId: m.getVNCKnowledgeGroupId,
      filterQuestions: m.getVNCQuestionsForGroup,
    })),
  ssa_quiz_ba_khi: () =>
    import('./ssaKnowledgeGroups').then((m) => ({
      courseLabel: 'SSA101',
      groups: m.SSA_KNOWLEDGE_GROUPS,
      getGroupId: m.getSSAKnowledgeGroupId,
      filterQuestions: m.getSSAQuestionsForGroup,
    })),
  ssa2_quiz_ba_khi: () =>
    import('./ssa2KnowledgeGroups').then((m) => ({
      courseLabel: 'SSA101',
      groups: m.SSA2_KNOWLEDGE_GROUPS,
      getGroupId: m.getSSA2KnowledgeGroupId,
      filterQuestions: m.getSSA2QuestionsForGroup,
    })),
  mmk_final_full: () =>
    import('./mmkKnowledgeGroups').then((m) => ({
      courseLabel: 'MMK101',
      groups: m.MMK_KNOWLEDGE_GROUPS,
      getGroupId: m.getMMKKnowledgeGroupId,
      filterQuestions: m.getMMKQuestionsForGroup,
    })),
  mmk2_quiz_ba_khi: () =>
    import('./mmk2KnowledgeGroups').then((m) => ({
      courseLabel: 'MMK101',
      groups: m.MMK2_KNOWLEDGE_GROUPS,
      getGroupId: m.getMMK2KnowledgeGroupId,
      filterQuestions: m.getMMK2QuestionsForGroup,
    })),
  mco302_quiz_ba_khi: () =>
    import('./mco302KnowledgeGroups').then((m) => ({
      courseLabel: 'MCO302',
      groups: m.MCO302_KNOWLEDGE_GROUPS,
      getGroupId: m.getMco302KnowledgeGroupId,
      filterQuestions: m.getMco302QuestionsForGroup,
    })),
  vnr202_quiz_ba_khi: () =>
    import('./vnr202KnowledgeGroups').then((m) => ({
      courseLabel: 'VNR202',
      groups: m.VNR202_KNOWLEDGE_GROUPS,
      getGroupId: m.getVnr202KnowledgeGroupId,
      filterQuestions: m.getVnr202QuestionsForGroup,
    })),
  vnr202_quiz_thay_phu: () =>
    import('./vnr202ThayPhuKnowledgeGroups').then((m) => ({
      courseLabel: 'VNR202',
      groups: m.VNR202_THAY_PHU_KNOWLEDGE_GROUPS,
      getGroupId: m.getVnr202ThayPhuKnowledgeGroupId,
      filterQuestions: m.getVnr202ThayPhuQuestionsForGroup,
    })),
  mln131_quiz_ba_khi: () =>
    import('./mln131KnowledgeGroups').then((m) => ({
      courseLabel: 'MLN131',
      groups: m.MLN131_KNOWLEDGE_GROUPS,
      getGroupId: m.getMln131KnowledgeGroupId,
      filterQuestions: m.getMln131QuestionsForGroup,
    })),
  mln131_quiz_thay_phu_3w: () =>
    import('./mln131ThayPhu3WKnowledgeGroups').then((m) => ({
      courseLabel: 'MLN131',
      groups: m.MLN131_THAY_PHU_3W_KNOWLEDGE_GROUPS,
      getGroupId: m.getMln131ThayPhu3WKnowledgeGroupId,
      filterQuestions: m.getMln131ThayPhu3WQuestionsForGroup,
    })),
  bcj201c_quiz_ba_khi: () =>
    import('./bcj201cKnowledgeGroups').then((m) => ({
      courseLabel: 'BCJ201c',
      groups: m.BCJ201C_KNOWLEDGE_GROUPS,
      getGroupId: m.getBcj201cKnowledgeGroupId,
      filterQuestions: m.getBcj201cQuestionsForGroup,
    })),
  pmg201c_quiz_ba_khi: () =>
    import('./pmg201cKnowledgeGroups').then((m) => ({
      courseLabel: 'PMG201c',
      groups: m.PMG201C_KNOWLEDGE_GROUPS,
      getGroupId: m.getPmg201cKnowledgeGroupId,
      filterQuestions: m.getPmg201cQuestionsForGroup,
    })),
};

export const KNOWLEDGE_GROUP_SET_IDS: ReadonlySet<string> = new Set(
  Object.keys(KNOWLEDGE_GROUP_LOADERS)
);

const configCache = new Map<string, KnowledgeGroupConfig>();

export function hasKnowledgeGroups(setId: string): boolean {
  return KNOWLEDGE_GROUP_SET_IDS.has(setId);
}

export function getCachedKnowledgeGroupConfig(setId: string): KnowledgeGroupConfig | undefined {
  return configCache.get(setId);
}

export async function loadKnowledgeGroupConfig(
  setId: string
): Promise<KnowledgeGroupConfig | undefined> {
  const cached = configCache.get(setId);
  if (cached) return cached;

  const loader = KNOWLEDGE_GROUP_LOADERS[setId];
  if (!loader) return undefined;

  const config = await loader();
  configCache.set(setId, config);
  return config;
}

export const MLN_RESEARCH_SET_IDS: ReadonlySet<string> = new Set([
  'mln111_su26_c1fe',
  'mln111_su26_c2fe',
  'mln111_su26_re',
  'mln111_sp25_fe',
  'mln111_sp25_re',
  'mln122_fa23_feb5',
  'mln122_sp26_c2fe',
  'mln122_su25_b5_1',
  'mln122_su26_c1fe',
  'mln122_su26_re',
]);

let mlnResearchCache: Record<string, string[]> | null = null;

export async function loadMlnResearchAnswerKeys(): Promise<Record<string, string[]>> {
  if (mlnResearchCache) return mlnResearchCache;
  const mod = await import('./mlnResearchAnswerKeys');
  mlnResearchCache = mod.MLN_RESEARCH_ANSWER_KEYS;
  return mlnResearchCache;
}
