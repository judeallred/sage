import { commands, OfferAsset, OfferRecord } from '@/bindings';
import { Params, Return } from '../commands';
import { HandlerContext } from '../handler';

export async function handleCreateOffer(
  params: Params<'chia_createOffer'>,
  context: HandlerContext,
) {
  if (!(await context.promptIfEnabled())) {
    throw new Error('Authentication failed');
  }

  const data = await commands.makeOffer({
    fee: params.fee ?? 0,
    offered_assets: params.offerAssets.map((asset) => ({
      asset_id: asset.assetId === '' ? null : asset.assetId,
      hidden_puzzle_hash: asset.hiddenPuzzleHash,
      amount: asset.amount,
    })),
    requested_assets: params.requestAssets.map((asset) => ({
      asset_id: asset.assetId === '' ? null : asset.assetId,
      hidden_puzzle_hash: asset.hiddenPuzzleHash,
      amount: asset.amount,
    })),
    expires_at_second: null,
  });

  return {
    offer: data.offer,
    id: data.offer_id,
  };
}

export async function handleTakeOffer(
  params: Params<'chia_takeOffer'>,
  context: HandlerContext,
) {
  if (!(await context.promptIfEnabled())) {
    throw new Error('Authentication failed');
  }

  const data = await commands.takeOffer({
    offer: params.offer,
    fee: params.fee ?? 0,
    auto_submit: true,
  });

  return { id: data.transaction_id };
}

export async function handleCancelOffer(
  params: Params<'chia_cancelOffer'>,
  context: HandlerContext,
) {
  if (!(await context.promptIfEnabled())) {
    throw new Error('Authentication failed');
  }

  if (params.offChain) {
    // Deleting a missing offer succeeds silently, so check that it exists first.
    await commands.getOffer({ offer_id: params.id });
    await commands.deleteOffer({ offer_id: params.id });
    return {};
  }

  await commands.cancelOffer({
    offer_id: params.id,
    fee: params.fee ?? 0,
    auto_submit: true,
  });

  return {};
}

const OFFERS_PAGE_SIZE = 50;

function offerAssetRecord(asset: OfferAsset) {
  return {
    assetId: asset.asset.asset_id,
    kind: asset.asset.kind,
    name: asset.asset.name,
    ticker: asset.asset.ticker,
    precision: asset.asset.precision,
    amount: asset.amount.toString(),
    royalty: asset.royalty.toString(),
    revocationAddress: asset.asset.revocation_address,
  };
}

function offerRecord(
  record: OfferRecord,
  includeOfferData: boolean,
): Return<'chia_getOfferRecord'> {
  return {
    id: record.offer_id,
    status: record.status,
    creationTimestamp: record.creation_timestamp,
    expirationHeight: record.summary.expiration_height,
    expirationTimestamp: record.summary.expiration_timestamp,
    fee: record.summary.fee.toString(),
    offered: record.summary.maker.map(offerAssetRecord),
    requested: record.summary.taker.map(offerAssetRecord),
    ...(includeOfferData ? { offer: record.offer } : {}),
  };
}

export async function handleGetAllOffers(
  params: Params<'chia_getAllOffers'>,
): Promise<Return<'chia_getAllOffers'>> {
  const data = await commands.getOffers({
    offset: params?.offset ?? 0,
    limit: params?.limit ?? OFFERS_PAGE_SIZE,
    status: params?.status ?? null,
    sort_mode: params?.sortMode ?? null,
    ascending: params?.ascending ?? false,
  });

  const includeOfferData = params?.includeOfferData ?? true;

  return {
    offers: data.offers.map((record) => offerRecord(record, includeOfferData)),
    total: data.total,
  };
}

export async function handleGetOfferRecord(
  params: Params<'chia_getOfferRecord'>,
): Promise<Return<'chia_getOfferRecord'>> {
  const { offer } = await commands.getOffer({ offer_id: params.id });
  return offerRecord(offer, params.includeOfferData ?? true);
}
