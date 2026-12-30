import type { NavigatorScreenParams } from '@react-navigation/native';
import type { AnalysisType } from '../api/analyzer';
import type { Tender } from '../api/tenders';

export type TabParamList = {
  Home: undefined;
  Opportunities: undefined;
  Copilot: undefined;
  CRM: undefined;
  More: undefined;
};

export type RootStackParamList = {
  Login: undefined;
  Tabs: NavigatorScreenParams<TabParamList> | undefined;
  OpportunityDetail: { id: string };
  OpportunityFilters: undefined;
  Proposals: { id: string };
  /** Without proposalId the newest proposal fills the message. */
  Apply: { id: string; proposalId?: string };
  Resumes: undefined;
  Applications: undefined;
  LeadDetail: { id: string };
  NewLead: undefined;
  OpportunityCopilot: { id: string; title: string };
  Notifications: undefined;
  Drafts: undefined;
  Draft: { id: string };
  LeadEngine: undefined;
  Company: { id: string };
  LeadFinder: undefined;
  FinderLead: { id: string };
  Scan: undefined;
  Tenders: undefined;
  Analyzer: undefined;
  Analysis: { type: AnalysisType; id: string };
  LeadReports: { id: string };
  SalesAgent: { id: string };
  Analytics: undefined;
  Sources: undefined;
  Automation: undefined;
  Settings: undefined;
  SavedSearches: undefined;
  Tender: { tender: Tender };
};
