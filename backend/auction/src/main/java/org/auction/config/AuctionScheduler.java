package org.auction.config;

import org.auction.service.AuctionService;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class AuctionScheduler {
    private final AuctionService service;

    public AuctionScheduler(AuctionService service) {
        this.service = service;
    }

    @Scheduled(fixedDelay = 5000)
    public void settleAuctions() {
        service.closeExpired();
    }
}
