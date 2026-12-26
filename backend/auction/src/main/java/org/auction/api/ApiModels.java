package org.auction.api;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public final class ApiModels {
    private ApiModels() {
    }

    public record RegisterRequest(@NotBlank @Size(max = 100) String name, @Email @NotBlank String email,
                                  @Size(min = 8, max = 100) String password,
                                  @Pattern(regexp = "(?i)BIDDER|AUCTIONEER", message = "Chỉ được đăng ký vai trò BIDDER hoặc AUCTIONEER.") String role) {
    }

    public record LoginRequest(@Email @NotBlank String email, @NotBlank String password) {
    }

    public record UserView(Long id, String name, String email, String role) {
    }

    public record AuthResponse(String token, UserView user) {
    }

    public record AuctionRequest(@NotBlank @Size(max = 180) String name, @NotBlank @Size(max = 80) String category,
                                 @NotBlank @Size(max = 120) String maker,
                                 @NotNull @DecimalMin("1") BigDecimal startingPrice,
                                 @NotNull @DecimalMin("1") BigDecimal bidIncrement, @Size(max = 1000) String imageUrl,
                                 @Size(max = 4000) String description, @NotBlank @Size(max = 120) String location,
                                 @NotNull Instant startsAt, @NotNull Instant endsAt) {
    }

    public record BidRequest(@NotNull @DecimalMin("1") BigDecimal amount) {
    }

    public record AuctionView(Long id, String name, String category, String maker, BigDecimal startingPrice,
                              BigDecimal currentPrice, BigDecimal bidIncrement, String imageUrl, String description,
                              String sellerName, String location, Instant startsAt, Instant endsAt, String status,
                              Long bidCount, UserView winner, Instant createdAt, Long sellerId) {
    }

    public record BidView(Long id, Long auctionId, String auctionName, UserView bidder, BigDecimal amount,
                          Instant placedAt) {
    }

    public record ChartPoint(Instant time, BigDecimal price) {
    }

    public record ErrorView(String message, Instant timestamp) {
    }

    public record AuctionUpdate(String type, AuctionView auction, BidView bid) {
    }
}
