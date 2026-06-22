import {
  Anchor, Baby, Bike, Building2, BusFront, Camera, Car, Church, Coffee, Dumbbell, Factory, Flag, Fuel, GraduationCap, Hammer, Heart, Hotel, House,
  Landmark, Leaf, MapPin, Music, Package, PawPrint, Scissors, ShoppingBag, SquareParking, Star, Stethoscope, Store, Tent, TreePine, Utensils, Warehouse,
  Wine, Wrench, createElement, type IconNode,
} from 'lucide';

/** The icons a collection can have. The names are stored, so they must stay. */
export const ICONS: Record<string, IconNode> = {
  'map-pin': MapPin, store: Store, 'shopping-bag': ShoppingBag, building: Building2, house: House, warehouse: Warehouse, factory: Factory, package: Package,
  wrench: Wrench, hammer: Hammer, car: Car, bike: Bike, bus: BusFront, parking: SquareParking, fuel: Fuel, anchor: Anchor,
  utensils: Utensils, coffee: Coffee, wine: Wine, hotel: Hotel, tent: Tent, tree: TreePine, leaf: Leaf, paw: PawPrint,
  stethoscope: Stethoscope, heart: Heart, dumbbell: Dumbbell, scissors: Scissors, baby: Baby, school: GraduationCap, landmark: Landmark, church: Church,
  music: Music, camera: Camera, star: Star, flag: Flag,
};

export function draw(node: IconNode): SVGElement {
  return createElement(['svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, node]);
}

export const icon = (name: string): SVGElement => draw(ICONS[name] ?? MapPin);
