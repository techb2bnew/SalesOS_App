import {
  createBottomTabNavigator,
  type BottomTabNavigationOptions,
} from '@react-navigation/bottom-tabs';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  Briefcase,
  House,
  Kanban,
  Menu,
  Sparkles,
  type LucideIcon,
} from 'lucide-react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { useAuth } from '../auth/AuthContext';

import { FiltersProvider } from '../opportunities/FiltersContext';
import { ApplicationsScreen } from '../screens/ApplicationsScreen';
import { ApplyScreen } from '../screens/ApplyScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { AutomationScreen } from '../screens/AutomationScreen';
import { AnalyzerScreen } from '../screens/AnalyzerScreen';
import { AnalysisScreen } from '../screens/AnalysisScreen';
import { LeadReportsScreen } from '../screens/LeadReportsScreen';
import { SalesAgentScreen } from '../screens/SalesAgentScreen';
import { AnalyticsScreen } from '../screens/AnalyticsScreen';
import { SourcesScreen } from '../screens/SourcesScreen';
import { SavedSearchesScreen } from '../screens/SavedSearchesScreen';
import { CompanyScreen } from '../screens/CompanyScreen';
import {
  CopilotScreen,
  OpportunityCopilotScreen,
} from '../screens/CopilotScreen';
import { CrmScreen } from '../screens/CrmScreen';
import { DraftScreen } from '../screens/DraftScreen';
import { DraftsScreen } from '../screens/DraftsScreen';
import { FinderLeadScreen } from '../screens/FinderLeadScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { LeadDetailScreen } from '../screens/LeadDetailScreen';
import { LeadEngineScreen } from '../screens/LeadEngineScreen';
import { LeadFinderScreen } from '../screens/LeadFinderScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { MoreScreen } from '../screens/MoreScreen';
import { NewLeadScreen } from '../screens/NewLeadScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { OpportunitiesScreen } from '../screens/OpportunitiesScreen';
import { OpportunityDetailScreen } from '../screens/OpportunityDetailScreen';
import {
  CloseFiltersButton,
  OpportunityFiltersScreen,
} from '../screens/OpportunityFiltersScreen';
import { ProposalsScreen } from '../screens/ProposalsScreen';
import { ResumesScreen } from '../screens/ResumesScreen';
import { ScanScreen } from '../screens/ScanScreen';
import { TenderScreen, TendersScreen } from '../screens/TendersScreen';
import { colors, fonts } from '../theme';
import { navigationRef, openWaiting } from './openNotification';
import type { RootStackParamList, TabParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

const theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.primaryText,
    background: colors.background,
    card: colors.card,
    text: colors.text,
    border: colors.border,
  },
};

const icons: Record<keyof TabParamList, LucideIcon> = {
  Home: House,
  Opportunities: Briefcase,
  Copilot: Sparkles,
  CRM: Kanban,
  More: Menu,
};

const tabOptions = ({
  route,
}: {
  route: { name: keyof TabParamList };
}): BottomTabNavigationOptions => {
  const Icon = icons[route.name];
  return {
    headerShown: false,
    tabBarActiveTintColor: colors.primaryText,
    tabBarInactiveTintColor: colors.textFaint,
    tabBarLabelStyle: styles.tabLabel,
    tabBarAllowFontScaling: false,
    tabBarIcon: ({ color }) => <Icon size={22} color={color} />,
  };
};

// The header calls this as a function, so hooks must stay in the component.
const closeFilters = () => <CloseFiltersButton />;

function Tabs() {
  return (
    <Tab.Navigator backBehavior="initialRoute" screenOptions={tabOptions}>
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Opportunities" component={OpportunitiesScreen} />
      <Tab.Screen name="Copilot" component={CopilotScreen} />
      <Tab.Screen name="CRM" component={CrmScreen} />
      <Tab.Screen name="More" component={MoreScreen} />
    </Tab.Navigator>
  );
}

export function RootNavigator() {
  const { status } = useAuth();
  if (status === 'loading') {
    // The splash covers this.
    return null;
  }
  const signedIn = status === 'signedIn';
  return (
    // Remounted on login and logout, so one user's filters never reach another.
    <FiltersProvider key={status}>
      <NavigationContainer
        ref={navigationRef}
        theme={theme}
        onReady={openWaiting}
      >
        <Stack.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: colors.background },
            headerTitleStyle: { fontFamily: fonts.semibold, fontSize: 17 },
            headerTintColor: colors.text,
            headerBackButtonDisplayMode: 'minimal',
            headerShadowVisible: false,
          }}
        >
          {signedIn ? (
            <>
              <Stack.Screen
                name="Tabs"
                component={Tabs}
                options={{ headerShown: false }}
              />
              <Stack.Screen
                name="OpportunityDetail"
                component={OpportunityDetailScreen}
                options={{ title: 'Opportunity' }}
              />
              <Stack.Screen
                name="OpportunityFilters"
                component={OpportunityFiltersScreen}
                options={{
                  title: 'Filters',
                  presentation: 'modal',
                  headerRight: closeFilters,
                  headerBackVisible: false,
                }}
              />
              <Stack.Screen name="Proposals" component={ProposalsScreen} />
              <Stack.Screen name="Apply" component={ApplyScreen} />
              <Stack.Screen name="Resumes" component={ResumesScreen} />
              <Stack.Screen
                name="Applications"
                component={ApplicationsScreen}
              />
              <Stack.Screen
                name="LeadDetail"
                component={LeadDetailScreen}
                options={{ title: 'Lead' }}
              />
              <Stack.Screen
                name="NewLead"
                component={NewLeadScreen}
                options={{ title: 'New lead' }}
              />
              <Stack.Screen
                name="OpportunityCopilot"
                component={OpportunityCopilotScreen}
                options={{ title: 'Copilot' }}
              />
              <Stack.Screen
                name="Notifications"
                component={NotificationsScreen}
                options={{ title: 'Notifications' }}
              />
              <Stack.Screen
                name="Drafts"
                component={DraftsScreen}
                options={{ title: 'Emails' }}
              />
              <Stack.Screen
                name="Draft"
                component={DraftScreen}
                options={{ title: 'Email' }}
              />
              <Stack.Screen
                name="LeadEngine"
                component={LeadEngineScreen}
                options={{ title: 'Lead Engine' }}
              />
              <Stack.Screen
                name="Company"
                component={CompanyScreen}
                options={{ title: 'Company' }}
              />
              <Stack.Screen
                name="LeadFinder"
                component={LeadFinderScreen}
                options={{ title: 'Lead Finder' }}
              />
              <Stack.Screen
                name="FinderLead"
                component={FinderLeadScreen}
                options={{ title: 'Lead' }}
              />
              <Stack.Screen
                name="Scan"
                component={ScanScreen}
                options={{ title: 'Find businesses' }}
              />
              <Stack.Screen
                name="Tenders"
                component={TendersScreen}
                options={{ title: 'Tenders (RFP)' }}
              />
              <Stack.Screen
                name="Tender"
                component={TenderScreen}
                options={{ title: 'Tender' }}
              />
              <Stack.Screen
                name="Analyzer"
                component={AnalyzerScreen}
                options={{ title: 'Website Analyzer' }}
              />
              <Stack.Screen
                name="Analysis"
                component={AnalysisScreen}
                options={{ title: 'Report' }}
              />
              <Stack.Screen
                name="LeadReports"
                component={LeadReportsScreen}
                options={{ title: 'Website and competitors' }}
              />
              <Stack.Screen
                name="SalesAgent"
                component={SalesAgentScreen}
                options={{ title: 'Messages and call script' }}
              />
              <Stack.Screen
                name="Analytics"
                component={AnalyticsScreen}
                options={{ title: 'Analytics' }}
              />
              <Stack.Screen
                name="Sources"
                component={SourcesScreen}
                options={{ title: 'Sources' }}
              />
              <Stack.Screen
                name="Automation"
                component={AutomationScreen}
                options={{ title: 'Automation Centre' }}
              />
              <Stack.Screen
                name="Settings"
                component={SettingsScreen}
                options={{ title: 'Settings' }}
              />
              <Stack.Screen
                name="SavedSearches"
                component={SavedSearchesScreen}
                options={{ title: 'Saved searches' }}
              />
            </>
          ) : (
            <Stack.Screen
              name="Login"
              component={LoginScreen}
              options={{ headerShown: false }}
            />
          )}
        </Stack.Navigator>
      </NavigationContainer>
    </FiltersProvider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  tabLabel: { fontFamily: fonts.medium, fontSize: 10.5 },
});
