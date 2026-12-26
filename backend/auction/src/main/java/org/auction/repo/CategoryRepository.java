package org.auction.repo;

import org.auction.domain.AssetCategory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface CategoryRepository extends JpaRepository<AssetCategory, Long> {
    Optional<AssetCategory> findByNameIgnoreCase(String name);
}
