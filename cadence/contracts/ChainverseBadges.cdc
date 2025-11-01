import NonFungibleToken from 0x631e88ae7f1d7c20
import MetadataViews from 0x631e88ae7f1d7c20

pub contract ChainverseBadges: NonFungibleToken {

    pub let CollectionStoragePath: StoragePath
    pub let CollectionPublicPath: PublicPath
    pub let MinterStoragePath: StoragePath

    pub let contractVersion: String

    pub var totalSupply: UInt64
    access(contract) var badgeSchemas: {String: BadgeSchema}
    access(contract) var badgeSerials: {String: UInt64}

    pub struct BadgeSchema {
        pub let key: String
        pub let name: String
        pub let description: String
        pub let image: String
        pub let tier: String?
        pub let maxSupply: UInt64?

        init(
            key: String,
            name: String,
            description: String,
            image: String,
            tier: String?,
            maxSupply: UInt64?
        ) {
            pre {
                key.length > 0: "schema key required"
                name.length > 0: "schema name required"
            }
            self.key = key
            self.name = name
            self.description = description
            self.image = image
            self.tier = tier
            self.maxSupply = maxSupply
        }
    }

    pub resource NFT: NonFungibleToken.INFT, MetadataViews.Resolver {
        pub let id: UInt64
        pub let schemaKey: String
        pub let serial: UInt64
        pub let issuedAt: UFix64
        pub let metadata: {String: String}

        init(
            id: UInt64,
            schemaKey: String,
            serial: UInt64,
            issuedAt: UFix64,
            metadata: {String: String}
        ) {
            self.id = id
            self.schemaKey = schemaKey
            self.serial = serial
            self.issuedAt = issuedAt
            self.metadata = metadata
        }

        pub fun resolveView(_ view: Type): AnyStruct? {
            switch view {
            case Type<MetadataViews.Display>():
                let schema = ChainverseBadges.getSchema(schemaKey: self.schemaKey)
                if schema == nil {
                    return MetadataViews.Display(
                        name: "Unknown Badge",
                        description: "Badge schema missing",
                        thumbnail: MetadataViews.HTTPFile(url: self.metadata.get(key: "image") ?? "", mimeType: "image/png")
                    )
                }
                return MetadataViews.Display(
                    name: schema!.name,
                    description: schema!.description,
                    thumbnail: MetadataViews.HTTPFile(url: schema!.image, mimeType: "image/png")
                )
            case Type<MetadataViews.Traits>():
                let traits: [MetadataViews.Trait] = [
                    MetadataViews.Trait(name: "Schema", value: self.schemaKey),
                    MetadataViews.Trait(name: "Serial", value: self.serial.toString()),
                    MetadataViews.Trait(name: "Issued At", value: self.issuedAt.toString())
                ]
                return MetadataViews.Traits(traits: traits)
            default:
                return nil
            }
        }
    }

    pub resource interface ChainverseCollectionPublic {
        pub fun getIDs(): [UInt64]
        pub fun borrowNFT(id: UInt64): &ChainverseBadges.NFT?
        pub fun borrowViewResolver(id: UInt64): &AnyResource{MetadataViews.Resolver}
    }

    pub resource Collection: NonFungibleToken.Provider, NonFungibleToken.Receiver, NonFungibleToken.CollectionPublic, MetadataViews.ResolverCollection, ChainverseCollectionPublic {
        pub var ownedNFTs: @{UInt64: ChainverseBadges.NFT}

        init() {
            self.ownedNFTs <- {}
        }

        pub fun withdraw(withdrawID: UInt64): @ChainverseBadges.NFT {
            let token <- self.ownedNFTs.remove(key: withdrawID) ?? panic("missing NFT")
            return <- token
        }

        pub fun deposit(token: @NonFungibleToken.NFT) {
            let nft <- token as! @ChainverseBadges.NFT
            let id = nft.id
            if self.ownedNFTs[id] != nil {
                destroy self.ownedNFTs[id]!
            }
            self.ownedNFTs[id] <-! nft
        }

        pub fun getIDs(): [UInt64] {
            return self.ownedNFTs.keys
        }

        pub fun borrowNFT(id: UInt64): &ChainverseBadges.NFT? {
            if self.ownedNFTs[id] == nil {
                return nil
            }
            return &self.ownedNFTs[id] as &ChainverseBadges.NFT?
        }

        pub fun borrowViewResolver(id: UInt64): &AnyResource{MetadataViews.Resolver} {
            return &self.ownedNFTs[id] as &AnyResource{MetadataViews.Resolver}
        }

        pub fun borrowViewResolverCollection(): &AnyResource{MetadataViews.ResolverCollection} {
            return &self as &AnyResource{MetadataViews.ResolverCollection}
        }

        destroy() {
            destroy self.ownedNFTs
        }
    }

    pub resource Minter {
        pub fun upsertSchema(schema: BadgeSchema) {
            ChainverseBadges.badgeSchemas[schema.key] = schema
        }

        pub fun mint(
            schemaKey: String,
            recipient: &ChainverseBadges.Collection{NonFungibleToken.CollectionPublic},
            metadata: {String: String}
        ): UInt64 {
            pre {
                ChainverseBadges.badgeSchemas[schemaKey] != nil: "schema missing"
            }

            let schema = ChainverseBadges.badgeSchemas[schemaKey]!
            let nextSerial = (ChainverseBadges.badgeSerials[schemaKey] ?? 0) + 1
            if schema.maxSupply != nil {
                assert(nextSerial <= schema.maxSupply!, message: "max supply reached")
            }

            let newId = ChainverseBadges.totalSupply + 1
            ChainverseBadges.totalSupply = newId
            ChainverseBadges.badgeSerials[schemaKey] = nextSerial

            let issuedAt = getCurrentBlock().timestamp
            let token <- create ChainverseBadges.NFT(
                id: newId,
                schemaKey: schemaKey,
                serial: nextSerial,
                issuedAt: issuedAt,
                metadata: metadata
            )

            recipient.deposit(token: <- token)
            return newId
        }
    }

    access(account) var minter: @Minter?

    pub fun createEmptyCollection(): @Collection {
        return <- create Collection()
    }

    pub fun borrowMinter(): &Minter {
        if self.minter == nil {
            panic("minter not stored")
        }
        return &self.minter! as &Minter
    }

    pub fun getSchema(schemaKey: String): BadgeSchema? {
        return self.badgeSchemas[schemaKey]
    }

    pub fun listSchemas(): [BadgeSchema] {
        let results: [BadgeSchema] = []
        for key in self.badgeSchemas.keys {
            results.append(self.badgeSchemas[key]!)
        }
        return results
    }

    init() {
        self.CollectionStoragePath = /storage/chainverseBadgesCollection
        self.CollectionPublicPath = /public/chainverseBadgesCollection
        self.MinterStoragePath = /storage/chainverseBadgesMinter
        self.contractVersion = "0.1.0"
        self.totalSupply = 0
        self.badgeSchemas = {}
        self.badgeSerials = {}

        self.minter <- create Minter()
    }

    destroy() {
        destroy self.minter
    }
}
