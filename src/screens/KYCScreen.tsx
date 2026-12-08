import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useApp } from '../context/AppContext';
import { KycBankVerificationModal } from '../components/common/KycBankVerificationModal';

export const KYCScreen: React.FC = () => {
  const { goBack } = useApp();

  return (
    <View style={styles.container}>
      <KycBankVerificationModal visible={true} onClose={goBack} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
});
