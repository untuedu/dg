package org.auction.service;

import org.auction.domain.AppUser;import org.auction.repo.UserRepository;import org.springframework.security.core.userdetails.UsernameNotFoundException;import org.springframework.stereotype.Service;import java.util.UUID;import java.util.concurrent.ConcurrentHashMap;
@Service public class SessionService {
 private final ConcurrentHashMap<String,Long> sessions=new ConcurrentHashMap<>(); private final UserRepository users;
 public SessionService(UserRepository users){this.users=users;}
 public String create(AppUser user){String token=UUID.randomUUID()+"."+UUID.randomUUID();sessions.put(token,user.getId());return token;}
 public AppUser resolve(String token){Long id=sessions.get(token);if(id==null)return null;AppUser user=users.findById(id).orElse(null);return user!=null&&user.isEnabled()?user:null;}
 public void revoke(String token){sessions.remove(token);}
}
