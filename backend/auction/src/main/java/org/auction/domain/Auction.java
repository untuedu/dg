package org.auction.domain;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "auctions", indexes = @Index(name = "idx_auction_status_end", columnList = "status,ends_at"))
public class Auction {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, length = 180)
    private String name;
    @Column(nullable = false, length = 80)
    private String category;
    @Column(nullable = false, length = 120)
    private String maker;
    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal startingPrice;
    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal currentPrice;
    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal bidIncrement;
    @Column(length = 1000)
    private String imageUrl;
    @Column(length = 4000)
    private String description;
    @Column(nullable = false, length = 80)
    private String sellerName;
    @Column(nullable = false, length = 120)
    private String location;
    @Column(nullable = false)
    private Instant startsAt;
    @Column(nullable = false)
    private Instant endsAt;
    @Column(nullable = false, length = 20)
    private String status = "SCHEDULED";
    @ManyToOne(fetch = FetchType.LAZY)
    private AppUser seller;
    @ManyToOne(fetch = FetchType.LAZY)
    private AppUser winner;
    @Column(nullable = false)
    private Instant createdAt = Instant.now();

    protected Auction() {
    }

    public Auction(String name, String category, String maker, BigDecimal startingPrice, BigDecimal bidIncrement, String imageUrl, String description, String sellerName, String location, Instant startsAt, Instant endsAt, AppUser seller) {
        this.name = name;
        this.category = category;
        this.maker = maker;
        this.startingPrice = startingPrice;
        this.currentPrice = startingPrice;
        this.bidIncrement = bidIncrement;
        this.imageUrl = imageUrl;
        this.description = description;
        this.sellerName = sellerName;
        this.location = location;
        this.startsAt = startsAt;
        this.endsAt = endsAt;
        this.seller = seller;
        this.status = startsAt.isAfter(Instant.now()) ? "SCHEDULED" : "LIVE";
    }

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getCategory() {
        return category;
    }

    public String getMaker() {
        return maker;
    }

    public BigDecimal getStartingPrice() {
        return startingPrice;
    }

    public BigDecimal getCurrentPrice() {
        return currentPrice;
    }

    public BigDecimal getBidIncrement() {
        return bidIncrement;
    }

    public String getImageUrl() {
        return imageUrl;
    }

    public String getDescription() {
        return description;
    }

    public String getSellerName() {
        return sellerName;
    }

    public String getLocation() {
        return location;
    }

    public Instant getStartsAt() {
        return startsAt;
    }

    public Instant getEndsAt() {
        return endsAt;
    }

    public String getStatus() {
        return status;
    }

    public AppUser getSeller() {
        return seller;
    }

    public AppUser getWinner() {
        return winner;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void recordBid(BigDecimal amount, AppUser bidder) {
        currentPrice = amount;
        winner = bidder;
    }

    public void close() {
        status = "ENDED";
    }

    public void activate() {
        if ("SCHEDULED".equals(status) && !startsAt.isAfter(Instant.now())) status = "LIVE";
    }
}
