export type UserRole = 'User' | 'Delivery' | 'Admin';

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  role: UserRole;
  organizationId?: string; // Optional organization assignment
  tiffinCredits?: number; // Available meal balance tokens
  createdAt: string;
}

export interface Organization {
  id: string;
  name: string;
  address: string;
  createdAt: string;
}

export type MealConfig = 'lunch' | 'dinner' | 'both';
export type DeliveryType = 'subscription' | 'one-time';

export interface Subscription {
  id: string;
  userId: string;
  type: DeliveryType;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD (calculated dynamically)
  baseEndDate: string; // YYYY-MM-DD (original calculated before extensions)
  extendedDays: number; // calculated increment
  totalMeals: number; // serviceableDays * mealsPerDay
  consumedMeals: number;
  remainingMeals: number;
  mealConfig: MealConfig;
  nextDayDelivery: boolean; // Toggle ON/OFF next day delivery
  createdAt: string;
}

export type DeliveryStatus = 'Ordered' | 'Delivered' | 'Cancelled';

export interface Delivery {
  id: string;
  subscriptionId?: string; // if part of a subscription
  userId: string;
  userName: string;
  userAddress: string;
  userPhone: string;
  organizationId?: string; // if user is in organization
  date: string; // YYYY-MM-DD
  mealType: 'lunch' | 'dinner';
  status: DeliveryStatus;
  updatedAt: string;
  updatedBy?: string; // delivery worker id
}

export interface NonServiceDay {
  id: string;
  date: string; // YYYY-MM-DD
  description: string;
  createdAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'alert' | 'expiry';
  timestamp: string;
  read: boolean;
}

// Stats interface for Admin
export interface AdminStats {
  totalUsers: number;
  activeSubscriptions: number;
  todaysDeliveries: {
    lunch: { ordered: number; delivered: number; cancelled: number };
    dinner: { ordered: number; delivered: number; cancelled: number };
  };
  upcomingExpiryCount: number;
  lowBalanceCount: number;
}
