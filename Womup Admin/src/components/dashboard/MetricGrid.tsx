import React from 'react';
import { View, StyleSheet } from 'react-native';
import { ShoppingBag, ShoppingCart, Users, Activity, Coins } from 'lucide-react-native';
import { MetricCard } from './MetricCard';

interface MetricGridProps {
  totalGmv: number;
  activeOrdersCount: number;
  totalCustomers: number;
  liveFleetCount: number;
  totalShoppingCoins?: number;
  onPressGmv?: () => void;
  onPressOrders?: () => void;
  onPressCustomers?: () => void;
  onPressFleet?: () => void;
  onPressCoins?: () => void;
}

export const MetricGrid: React.FC<MetricGridProps> = ({
  totalGmv,
  activeOrdersCount,
  totalCustomers,
  liveFleetCount,
  totalShoppingCoins = 0,
  onPressGmv,
  onPressOrders,
  onPressCustomers,
  onPressFleet,
  onPressCoins,
}) => {
  return (
    <View style={styles.grid}>
      {/* Row 1: Total GMV & Active Orders */}
      <View style={styles.row}>
        <MetricCard
          label="Total GMV"
          value={totalGmv > 0 ? `₹${totalGmv.toLocaleString()}` : '₹0'}
          trend={totalGmv > 0 ? 'Active' : '0.0%'}
          isPositive={totalGmv > 0}
          icon={ShoppingBag}
          iconBgColor="#8C52FF"
          sparklineColor="#8C52FF"
          onPress={onPressGmv}
        />
        <View style={styles.spacer} />
        <MetricCard
          label="Active Orders"
          value={String(activeOrdersCount)}
          trend={activeOrdersCount > 0 ? 'Active' : '0.0%'}
          isPositive={activeOrdersCount > 0}
          icon={ShoppingCart}
          iconBgColor="#268BFA"
          sparklineColor="#268BFA"
          onPress={onPressOrders}
        />
      </View>

      {/* Row 2: Total Customers & Live Fleet */}
      <View style={styles.row}>
        <MetricCard
          label="Total Customers"
          value={
            totalCustomers >= 1_000_000
              ? `${Math.floor(totalCustomers / 1_000_000)}M`
              : totalCustomers >= 1_000
              ? `${Math.floor(totalCustomers / 1_000)}k`
              : String(totalCustomers)
          }
          trend="Live"
          isPositive={true}
          icon={Users}
          iconBgColor="#13C783"
          sparklineColor="#13C783"
          onPress={onPressCustomers}
        />
        <View style={styles.spacer} />
        <MetricCard
          label="Live Fleet"
          value={String(liveFleetCount)}
          trend="↑ 0.0%"
          isPositive={true}
          icon={Activity}
          iconBgColor="#FF922E"
          sparklineColor="#FF922E"
          onPress={onPressFleet}
        />
      </View>

      {/* Row 3: Total Shopping Coins (Sum of all users) */}
      <View style={styles.row}>
        <MetricCard
          label="Total SC Coins (All Users)"
          value={totalShoppingCoins > 0 ? totalShoppingCoins.toLocaleString('en-IN', { maximumFractionDigits: 2 }) : '0'}
          trend="Live Sum"
          isPositive={totalShoppingCoins > 0}
          icon={Coins}
          iconBgColor="#F59E0B"
          sparklineColor="#F59E0B"
          onPress={onPressCoins}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  grid: {
    marginBottom: 14,
    gap: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  spacer: {
    width: 12,
  },
});

