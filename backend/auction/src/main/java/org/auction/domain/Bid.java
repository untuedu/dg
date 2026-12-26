package org.auction.domain;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "bids", indexes = @Index(name = "idx_bid_auction_time", columnList = "auction_id,placed_at"))
public class Bid {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Auction auction;
    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    private AppUser bidder;
    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal amount;
    @Column(nullable = false)
    private Instant placedAt = Instant.now();

    protected Bid() {
    }

    public Bid(Auction auction, AppUser bidder, BigDecimal amount) {
        this.auction = auction;
        this.bidder = bidder;
        this.amount = amount;
    }

    public Bid(Auction auction, AppUser bidder, BigDecimal amount, Instant placedAt) {
        this.auction = auction;
        this.bidder = bidder;
        this.amount = amount;
        this.placedAt = placedAt;
    }

    public Long getId() {
        return id;
    }

    public Auction getAuction() {
        return auction;
    }

    public AppUser getBidder() {
        return bidder;
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public Instant getPlacedAt() {
        return placedAt;
    }
}
