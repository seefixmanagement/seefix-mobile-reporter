export interface BuildingDto {
  id: string;
  code: string;
  name: string;
  isActive?: boolean;
  description?: string | null;
}

export interface BuildingFloorDto {
  id: string;
  buildingId: string;
  code: string;
  name: string;
  sortOrder: number;
}

export interface FacilityLocationDto {
  id: string;
  buildingId: string;
  floorId?: string | null;
  buildingCode?: string;
  buildingName?: string;
  floor: string | null;
  roomOrArea: string | null;
  locationType?: string | null;
  code?: string | null;
  notes?: string | null;
}

export interface ItemsResponse<T> {
  items: T[];
}
