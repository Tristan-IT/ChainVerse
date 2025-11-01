import ChainverseBadges from 0xCHAINVERSEADMIN
import NonFungibleToken from 0x631e88ae7f1d7c20

transaction(
    recipient: Address,
    schemaKey: String,
    metadata: {String: String}
) {
    let minter: &ChainverseBadges.Minter
    let collection: &ChainverseBadges.Collection{NonFungibleToken.CollectionPublic}

    prepare(acct: auth(Account)) {
        self.minter = ChainverseBadges.borrowMinter()
        self.collection = getAccount(recipient)
            .getCapability(ChainverseBadges.CollectionPublicPath)
            .borrow<&ChainverseBadges.Collection{NonFungibleToken.CollectionPublic}>()
            ?? panic("recipient does not have a ChainverseBadges collection capability")
    }

    execute {
        let newId = self.minter.mint(
            schemaKey: schemaKey,
            recipient: self.collection,
            metadata: metadata
        )
        log({
            "event": "mint_badge",
            "schema": schemaKey,
            "nftId": newId,
            "recipient": recipient
        })
    }
}
