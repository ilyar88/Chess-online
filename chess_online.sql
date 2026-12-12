use chess_online;

create table users (
    id int auto_increment primary key,
    username varchar(255) unique,
    email varchar(255) unique,
    password varchar(255)
);

create table user_info (
    user_id int,
    user_rank enum('Beginner', 'Intermediate', 'Advanced', 'Expert') default 'Beginner',
    user_points int default 1200,
    key userID(user_id),
    constraint userID foreign key(user_id) references users(id) on delete cascade
);

create table games (
    id int auto_increment primary key,
    timer varchar(2),
    moves text not null,
    user_id_light int,
    user_id_black int,
    winner int, -- id of the winner, 0 for a draw (existing database: alter table games add column winner int;)
    started_at timestamp default current_timestamp,
    completed_at timestamp default current_timestamp,
    key userID_light(user_id_light),
    constraint userID_Light foreign key(user_id_light) references users(id) on delete cascade,
    key userID_black(user_id_black),
    constraint userID_Black foreign key(user_id_black) references users(id) on delete cascade
);

delimiter $$
create procedure createuser(
    in _username varchar(255),
    in _email varchar(255),
    in _password varchar(255)
)
begin
    declare userid int;
    insert into users(username, email, password) values(_username, _email, _password);
    select id into userid from users where username = _username;
    insert into user_info(user_id) values(userid);
end $$
delimiter ;

-- The rank of a player by his points (used for both players in updatescores)
delimiter $$
create function getrank(points int) returns varchar(20) deterministic
begin
    if points <= 1200 then
        return 'beginner';
    elseif points <= 1800 then
        return 'intermediate';
    elseif points <= 2200 then
        return 'advanced';
    end if;

    return 'expert';
end $$
delimiter ;

delimiter $$
create procedure updatescores(
    in username_1 varchar(255),
    in points_1 int,
    in username_2 varchar(255),
    in points_2 int
)
begin
    declare userid_1 int;
    declare userid_2 int;
    declare user_rank_1 varchar(20) default 'beginner';
    declare user_rank_2 varchar(20) default 'beginner';

    select id into userid_1 from users where username = username_1;
    select id into userid_2 from users where username = username_2;

    set user_rank_1 := getrank(points_1);
    set user_rank_2 := getrank(points_2);

    update user_info set user_points = points_1, user_rank = user_rank_1 where user_id = userid_1;
    update user_info set user_points = points_2, user_rank = user_rank_2 where user_id = userid_2;
end $$
delimiter ;

-- Queries
select * from users;
select * from user_info;

select * from games;
