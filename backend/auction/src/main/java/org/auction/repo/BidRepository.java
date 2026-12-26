package org.auction.repo;

import org.auction.domain.Bid;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface BidRepository extends JpaRepository<Bid, Long> {
    List<Bid> findByAuctionIdOrderByPlacedAtDesc(Long auctionId);

    List<Bid> findByBidderIdOrderByPlacedAtDesc(Long bidderId);

    List<Bid> findByAuction_Seller_IdOrderByPlacedAtDesc(Long sellerId);

    long countByAuctionId(Long auctionId);

    void deleteByAuctionId(Long auctionId);
}
