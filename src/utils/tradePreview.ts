import { getBoardTiles } from '../shared/boardData';
import { PropertyGroup, RoomState } from '../shared/types';

export interface PostTradePreview {
  /** Resulting ownerId per tileIndex after applying offerProps and requestProps */
  ownerByTile: Record<number, string | null>;
  /** Tiles moving from partner to playerId */
  gainedByMe: Set<number>;
  /** Tiles moving from playerId to partnerId */
  givenToPartner: Set<number>;
  /** Sectors that become complete monopolies for playerId after the trade */
  newMonopoliesForMe: PropertyGroup[];
  /** Sectors that become complete monopolies for partnerId after the trade */
  newMonopoliesForPartner: PropertyGroup[];
}

export function computePostTradePreview(
  room: RoomState,
  playerId: string,
  partnerId: string,
  offerProps: number[],
  requestProps: number[]
): PostTradePreview {
  const tiles = getBoardTiles(room.deckId);
  const gainedByMe = new Set<number>(requestProps);
  const givenToPartner = new Set<number>(offerProps);

  const beforeOwner: Record<number, string | null> = {};
  const ownerByTile: Record<number, string | null> = {};

  for (const [idxStr, prop] of Object.entries(room.properties)) {
    const idx = Number(idxStr);
    beforeOwner[idx] = prop.ownerId;
    if (givenToPartner.has(idx) && prop.ownerId === playerId && partnerId) {
      ownerByTile[idx] = partnerId;
    } else if (gainedByMe.has(idx) && prop.ownerId === partnerId) {
      ownerByTile[idx] = playerId;
    } else {
      ownerByTile[idx] = prop.ownerId;
    }
  }

  // Group all property tiles by sector
  const sectorTiles = new Map<PropertyGroup, number[]>();
  for (const tile of tiles) {
    if (tile.kind !== 'property' || !tile.group) continue;
    const list = sectorTiles.get(tile.group) ?? [];
    list.push(tile.index);
    sectorTiles.set(tile.group, list);
  }

  const newMonopoliesForMe: PropertyGroup[] = [];
  const newMonopoliesForPartner: PropertyGroup[] = [];

  for (const [group, indices] of sectorTiles.entries()) {
    const meBefore = indices.every((i) => beforeOwner[i] === playerId);
    const meAfter = indices.every((i) => ownerByTile[i] === playerId);
    if (!meBefore && meAfter) {
      newMonopoliesForMe.push(group);
    }

    if (partnerId) {
      const partnerBefore = indices.every((i) => beforeOwner[i] === partnerId);
      const partnerAfter = indices.every((i) => ownerByTile[i] === partnerId);
      if (!partnerBefore && partnerAfter) {
        newMonopoliesForPartner.push(group);
      }
    }
  }

  return {
    ownerByTile,
    gainedByMe,
    givenToPartner,
    newMonopoliesForMe,
    newMonopoliesForPartner,
  };
}

export interface LiquidationPotential {
  sellableBranches: number;
  mortgageableAssets: number;
  estimatedCash: number;
}

/**
 * Estimates how much cash a player can still raise by selling built branches
 * (50% of houseCost) and mortgaging unmortgaged properties (50% of price)
 * before declaring bankruptcy.
 */
export function computeLiquidationPotential(
  room: RoomState,
  playerId: string
): LiquidationPotential {
  const tiles = getBoardTiles(room.deckId);
  let sellableBranches = 0;
  let mortgageableAssets = 0;
  let estimatedCash = 0;

  for (const [idxStr, prop] of Object.entries(room.properties)) {
    if (prop.ownerId !== playerId) continue;
    const tile = tiles[Number(idxStr)];
    if (!tile) continue;

    if (prop.houses > 0 && tile.houseCost) {
      sellableBranches += prop.houses;
      estimatedCash += prop.houses * Math.floor(tile.houseCost / 2);
    }

    if (!prop.mortgaged && tile.price) {
      mortgageableAssets += 1;
      estimatedCash += Math.floor(tile.price / 2);
    }
  }

  return {
    sellableBranches,
    mortgageableAssets,
    estimatedCash,
  };
}

export type BoardTileTradeAction =
  | { kind: 'toggle_offer' }
  | { kind: 'toggle_request' }
  | { kind: 'locked_branches'; ownerSide: 'me' | 'partner' }
  | { kind: 'ineligible' };

export type TileTradeVisualState =
  | 'selected_offer'
  | 'selected_request'
  | 'eligible_mine'
  | 'eligible_partner'
  | 'locked'
  | 'inactive';

export function toggleTradeTileIndex(list: number[], tileIndex: number): number[] {
  return list.includes(tileIndex)
    ? list.filter((idx) => idx !== tileIndex)
    : [...list, tileIndex];
}

export function resolveBoardTileTradeAction(
  room: RoomState,
  playerId: string,
  partnerId: string,
  tileIndex: number,
  checkTradable: (r: RoomState, ownerId: string, idx: number) => boolean
): BoardTileTradeAction {
  const prop = room.properties[tileIndex];
  if (!prop || !prop.ownerId) {
    return { kind: 'ineligible' };
  }
  if (prop.ownerId === playerId) {
    return checkTradable(room, playerId, tileIndex)
      ? { kind: 'toggle_offer' }
      : { kind: 'locked_branches', ownerSide: 'me' };
  }
  if (partnerId && prop.ownerId === partnerId) {
    return checkTradable(room, partnerId, tileIndex)
      ? { kind: 'toggle_request' }
      : { kind: 'locked_branches', ownerSide: 'partner' };
  }
  return { kind: 'ineligible' };
}

export function getTileTradeVisualState(
  room: RoomState,
  playerId: string,
  partnerId: string,
  offerProps: number[],
  requestProps: number[],
  tileIndex: number,
  checkTradable: (r: RoomState, ownerId: string, idx: number) => boolean
): TileTradeVisualState {
  const action = resolveBoardTileTradeAction(room, playerId, partnerId, tileIndex, checkTradable);
  if (action.kind === 'toggle_offer') {
    return offerProps.includes(tileIndex) ? 'selected_offer' : 'eligible_mine';
  }
  if (action.kind === 'toggle_request') {
    return requestProps.includes(tileIndex) ? 'selected_request' : 'eligible_partner';
  }
  if (action.kind === 'locked_branches') {
    return 'locked';
  }
  return 'inactive';
}

export interface TradeBalanceEvaluation {
  totalOffer: number;
  totalRequest: number;
  isEmpty: boolean;
  isValid: boolean;
  minRequest: number;
  maxRequest: number;
  minOffer: number;
  maxOffer: number;
  reason: string | null;
}

export function getTileTradeValue(room: RoomState, tileIndex: number): number {
  const tile = getBoardTiles(room.deckId)[tileIndex];
  if (!tile?.price) return 0;
  const prop = room.properties[tileIndex];
  return prop?.mortgaged ? Math.floor(tile.price / 2) : tile.price;
}

/**
 * Enforces the 2x trade fairness rule: total offered value and total requested value
 * (cash + asset face/mortgaged values) must both be positive and within a 2x ratio
 * of each other (0.5x <= ratio <= 2x).
 */
export function evaluateTradeBalance(
  room: RoomState,
  offerCash: number,
  requestCash: number,
  offerProps: number[],
  requestProps: number[]
): TradeBalanceEvaluation {
  const cleanOfferCash = Math.max(0, Math.floor(Number.isFinite(offerCash) ? offerCash : 0));
  const cleanRequestCash = Math.max(0, Math.floor(Number.isFinite(requestCash) ? requestCash : 0));
  const uniqueOffer = [...new Set(offerProps)];
  const uniqueRequest = [...new Set(requestProps)];

  const offerAssetsVal = uniqueOffer.reduce((acc, idx) => acc + getTileTradeValue(room, idx), 0);
  const requestAssetsVal = uniqueRequest.reduce((acc, idx) => acc + getTileTradeValue(room, idx), 0);

  const totalOffer = cleanOfferCash + offerAssetsVal;
  const totalRequest = cleanRequestCash + requestAssetsVal;

  const isEmpty =
    cleanOfferCash === 0 &&
    cleanRequestCash === 0 &&
    uniqueOffer.length === 0 &&
    uniqueRequest.length === 0;

  const minRequest = totalOffer > 0 ? Math.ceil(totalOffer / 2) : 0;
  const maxRequest = totalOffer > 0 ? totalOffer * 2 : 0;
  const minOffer = totalRequest > 0 ? Math.ceil(totalRequest / 2) : 0;
  const maxOffer = totalRequest > 0 ? totalRequest * 2 : 0;

  if (isEmpty) {
    return {
      totalOffer,
      totalRequest,
      isEmpty: true,
      isValid: false,
      minRequest,
      maxRequest,
      minOffer,
      maxOffer,
      reason: 'Добавьте деньги или выберите карточки на карте.',
    };
  }

  if (totalOffer <= 0 || totalRequest <= 0) {
    return {
      totalOffer,
      totalRequest,
      isEmpty: false,
      isValid: false,
      minRequest,
      maxRequest,
      minOffer,
      maxOffer,
      reason: 'Обе стороны должны участвовать в обмене (разница не более ×2).',
    };
  }

  if (totalRequest < minRequest) {
    return {
      totalOffer,
      totalRequest,
      isEmpty: false,
      isValid: false,
      minRequest,
      maxRequest,
      minOffer,
      maxOffer,
      reason: 'Разница превышает ×2 — увеличьте запрос или уменьшите предложение.',
    };
  }

  if (totalRequest > maxRequest) {
    return {
      totalOffer,
      totalRequest,
      isEmpty: false,
      isValid: false,
      minRequest,
      maxRequest,
      minOffer,
      maxOffer,
      reason: 'Разница превышает ×2 — уменьшите запрос или увеличьте предложение.',
    };
  }

  return {
    totalOffer,
    totalRequest,
    isEmpty: false,
    isValid: true,
    minRequest,
    maxRequest,
    minOffer,
    maxOffer,
    reason: null,
  };
}


