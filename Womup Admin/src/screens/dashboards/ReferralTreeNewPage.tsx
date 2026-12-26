import React from 'react';
import { ScrollView } from 'react-native';
import { ReferralTreeSection } from '../../components/dashboard/ReferralTreeSection';

export const ReferralTreeNewPage: React.FC = () => (
  <ScrollView
    style={{ flex: 1, backgroundColor: '#F8FAFC' }}
    contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
    showsVerticalScrollIndicator={false}
  >
    <ReferralTreeSection />
  </ScrollView>
);
