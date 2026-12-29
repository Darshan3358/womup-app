import React from 'react';
import { CategoryQueueView } from '../components/approvals/CategoryQueueView';
import { useAdminState } from '../context/AdminStateContext';

export const PendingKycScreen: React.FC = () => {
  const { setActiveTab } = useAdminState();
  return <CategoryQueueView category="customer-kyc" onBack={() => setActiveTab('Users')} />;
};
