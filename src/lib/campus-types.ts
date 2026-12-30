export type CampusAlertCategory = "water" | "energy" | "transport" | "restaurant" | "operations";

export type CampusAlert = {
  id: string;
  title: string;
  summary: string;
  publishedAt: string;
  url: string;
  category: CampusAlertCategory;
};

export type CampusPublication = {
  title: string;
  summary: string;
  publishedAt: string;
  url: string;
  lunch?: string;
  dinner?: string;
  vegetarian?: string;
};

export type RestaurantHours = {
  meal: "Café da manhã" | "Almoço" | "Jantar";
  weekdays: string;
  weekends: string;
  price: string;
};

export type CampusData = {
  updatedAt: string;
  restaurant: {
    hours: RestaurantHours[];
    latestPublication?: CampusPublication;
    instagramProfile: string;
    officialPage: string;
  };
  transport: {
    name: string;
    description: string;
    scheduleUrl: string;
    officialPage: string;
    updatedAt: string;
  };
  alerts: CampusAlert[];
};
