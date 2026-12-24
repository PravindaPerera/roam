export interface Photo {
  src: string;
  caption?: string;
  alt?: string;
}
export interface Memory {
  id: string;
  title: string;
  date?: string;
  story?: string;
  images?: Photo[];
}
export interface Visit {
  id: string;
  title?: string;
  startDate?: string;
  endDate?: string;
  description?: string;
  memories?: Memory[];
}
export interface City {
  id: string;
  name: string;
  coordinates: { lat: number; lng: number };
  region?: string;
  description?: string;
  coverImage?: string;
  favorite?: boolean;
  tags?: string[];
  visits?: Visit[];
}
export interface Collection {
  schemaVersion: 2;
  mode: "demo" | "local" | "private";
  countries: { country: string; locations: City[] }[];
}
export interface Place {
  id: string;
  name: string;
  country?: string;
  lat: number;
  lng: number;
}
export interface Legacy {
  places: Omit<Place, "id">[];
}

// Keep the map lightweight. Fetch journal content by stable ID on selection.
export function travelIndex(data: Collection | Legacy) {
  const cities = new Map<string, City>();
  const places: Place[] = [];
  if ("places" in data) {
    data.places.forEach(({ lat, lng, name, country }, i) => {
      const id = "legacy-" + i;
      cities.set(id, { id, name, coordinates: { lat, lng } });
      places.push({ id, name, country, lat, lng });
    });
  } else {
    if (data.schemaVersion !== 2) throw Error("Unsupported travel schema");
    for (const { country, locations } of data.countries) {
      for (const city of locations) {
        cities.set(city.id, city);
        places.push({ id: city.id, name: city.name, country, ...city.coordinates });
      }
    }
  }
  return { places, cities };
}
