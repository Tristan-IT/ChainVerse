import ChainverseBadges from 0xCHAINVERSEADMIN
import MetadataViews from 0x631e88ae7f1d7c20
import NonFungibleToken from 0x631e88ae7f1d7c20

access(all) fun main(account: Address): {UInt64: {String: String}} {
    let capability: Capability<&ChainverseBadges.Collection> = getAccount(account)
        .getCapability<&ChainverseBadges.Collection>(ChainverseBadges.CollectionPublicPath)

    if !capability.check() {
        return {}
    }

    let collection = capability.borrow()
        ?? panic("account does not expose Chainverse badges")

    let ids = collection.getIDs()
    let results: {UInt64: {String: String}} = {}

    for id in ids {
        let resolver = collection.borrowViewResolver(id: id)
        let display = resolver.resolveView(Type<MetadataViews.Display>()) as! MetadataViews.Display

        var schemaKey = ""
        var serial = ""
        var issuedAt = ""
        var streakMeta = ""

        if let nft = collection.borrowNFT(id: id) as? &ChainverseBadges.NFT {
            schemaKey = nft.schemaKey
            serial = nft.serial.toString()
            issuedAt = nft.issuedAt.toString()
            if let metaStreak = nft.metadata["streak"] {
                streakMeta = metaStreak
            }
        }

        results[id] = {
            "id": id.toString(),
            "name": display.name,
            "description": display.description,
            "thumbnail": display.thumbnail.url,
            "schemaKey": schemaKey,
            "serial": serial,
            "issuedAt": issuedAt,
            "streak": streakMeta
        }
    }

    return results
}
