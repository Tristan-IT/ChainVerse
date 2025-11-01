import ChainverseBadges from 0xCHAINVERSEADMIN
import NonFungibleToken from 0x631e88ae7f1d7c20

transaction() {
    prepare(acct: auth(Account)) {
        if acct.storage[ChainverseBadges.CollectionStoragePath] != nil {
            return
        }

        let collection <- ChainverseBadges.createEmptyCollection()
        acct.storage[ChainverseBadges.CollectionStoragePath] <-! collection

        acct.capabilities.borrow<&{NonFungibleToken.Receiver}>(ChainverseBadges.CollectionPublicPath)
            ?? acct.capabilities.create(ChainverseBadges.CollectionPublicPath, target: CapabilityTarget(storagePath: ChainverseBadges.CollectionStoragePath))
    }
}
