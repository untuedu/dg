package org.auction;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;
import java.util.TimeZone;

@SpringBootApplication
@EnableScheduling
public class AuctionApplication {

    public static void main(String[] args) {
        // PgJDBC sends the JVM default timezone during connection startup. Some
        // PostgreSQL installations reject the legacy alias "Asia/Saigon".
        TimeZone.setDefault(TimeZone.getTimeZone("UTC"));
        SpringApplication.run(AuctionApplication.class, args);
    }

}
