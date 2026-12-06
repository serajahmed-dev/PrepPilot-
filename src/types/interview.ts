export type RoleTrack =
  | 'Algorithms & Data Structures'
  | 'Frontend Engineering'
  | 'Backend Systems'
  | 'Full-Stack Engineering'
  | 'System Design'
  | 'Cloud & DevOps';

export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export type InterviewMode = 'Live Coding' | 'System Design' | 'Debugging & Review';

export type ProgrammingLanguage = 'typescript' | 'javascript' | 'python' | 'java' | 'cpp';

export type ThinkingDepth = 'LOW' | 'MEDIUM' | 'HIGH';

export type InterviewerStrictness = 'Encouraging Mentor' | 'Balanced Tech Loop' | 'Bar Raiser';

export type AvatarState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'impressed' | 'encouraging';

export interface QuestionExample {
  input: string;
  output: string;
  explanation?: string;
}

export interface InterviewQuestion {
  id: string;
  title: string;
  role: RoleTrack;
  category: string;
  difficulty: Difficulty;
  mode: InterviewMode;
  estimatedMinutes: number;
  prompt: string;
  constraints: string[];
  examples: QuestionExample[];
  starterCode: Record<ProgrammingLanguage, string>;
  optimalComplexity: {
    time: string;
    space: string;
  };
  evaluationRubric: string[];
  socraticHints: string[];
  interviewerIntro: string;
  isAiGenerated?: boolean;
  localTestRunner?: {
    functionName: string;
    cases: Array<{
      label: string;
      argsExpr: string;
      expectedJson: string;
    }>;
  };
}

export interface RubricBreakdown {
  correctness: number;
  timeSpaceComplexity: number;
  codeQuality: number;
  communication: number;
  edgeCases: number;
}

export interface EvaluationResult {
  overallScore: number;
  verdict: 'Strong Hire' | 'Hire' | 'Borderline' | 'Needs Improvement';
  avatarMood: 'impressed' | 'encouraging';
  rubricBreakdown: RubricBreakdown;
  timeComplexityDetected: string;
  spaceComplexityDetected: string;
  strengths: string[];
  improvements: string[];
  optimalApproach: string;
  followUpQuestion: string;
  interviewerFeedback: string;
}

export interface InterviewSessionRecord {
  id: string;
  questionId: string;
  questionTitle: string;
  role: RoleTrack;
  difficulty: Difficulty;
  language: ProgrammingLanguage;
  completedAt: string;
  durationMinutes: number;
  hintsUsed: number;
  codeSnapshot: string;
  explanationSnapshot: string;
  evaluation: EvaluationResult;
}

export interface ChatMessage {
  id: string;
  sender: 'interviewer' | 'candidate';
  text: string;
  timestamp: string;
}

export interface StudioConfig {
  model: string;
  thinkingDepth: ThinkingDepth;
  strictness: InterviewerStrictness;
  interviewerName: string;
  interviewerTitle: string;
  customAddendum: string;
}
