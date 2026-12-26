package org.auction.repo;

import jakarta.persistence.LockModeType;
import org.auction.domain.Auction;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface AuctionRepository extends JpaRepository<Auction, Long> {
    List<Auction> findAllByOrderByCreatedAtDesc();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from Auction a where a.id=:id")
    Optional<Auction> lockById(@Param("id") Long id);

    List<Auction> findByStatusAndEndsAtLessThanEqual(String status, Instant at);

    List<Auction> findByStatusAndStartsAtLessThanEqual(String status, Instant at);
}
