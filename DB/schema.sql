-- CRM Database Schema
-- Compatible with MySQL / MariaDB

CREATE DATABASE IF NOT EXISTS crm_db;
USE crm_db;

-- ─────────────────────────────────────────
-- Companies
-- ─────────────────────────────────────────
CREATE TABLE Companies (
  id          INT           NOT NULL AUTO_INCREMENT,
  name        VARCHAR(255)  NOT NULL,
  industry    VARCHAR(100),
  website     VARCHAR(255),
  created_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
);

-- ─────────────────────────────────────────
-- Users
-- ─────────────────────────────────────────
CREATE TABLE Users (
  id      INT           NOT NULL AUTO_INCREMENT,
  name    VARCHAR(255)  NOT NULL,
  email   VARCHAR(255)  NOT NULL UNIQUE,
  role    ENUM('admin','sales') NOT NULL DEFAULT 'sales',
  PRIMARY KEY (id)
);

-- ─────────────────────────────────────────
-- Contacts
-- ─────────────────────────────────────────
CREATE TABLE Contacts (
  id          INT           NOT NULL AUTO_INCREMENT,
  first_name  VARCHAR(100)  NOT NULL,
  last_name   VARCHAR(100)  NOT NULL,
  email       VARCHAR(255)  UNIQUE,
  phone       VARCHAR(50),
  company_id  INT,
  created_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_contact_company
    FOREIGN KEY (company_id) REFERENCES Companies(id)
    ON DELETE SET NULL ON UPDATE CASCADE
);

-- ─────────────────────────────────────────
-- Deals
-- ─────────────────────────────────────────
CREATE TABLE Deals (
  id          INT           NOT NULL AUTO_INCREMENT,
  title       VARCHAR(255)  NOT NULL,
  value       FLOAT         NOT NULL DEFAULT 0,
  stage       ENUM('lead','qualified','negotiation','closed') NOT NULL DEFAULT 'lead',
  contact_id  INT,
  created_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_deal_contact
    FOREIGN KEY (contact_id) REFERENCES Contacts(id)
    ON DELETE SET NULL ON UPDATE CASCADE
);

-- ─────────────────────────────────────────
-- Interactions
-- ─────────────────────────────────────────
CREATE TABLE Interactions (
  id               INT       NOT NULL AUTO_INCREMENT,
  type             ENUM('call','email','meeting') NOT NULL,
  notes            TEXT,
  interaction_date DATETIME  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  contact_id       INT,
  PRIMARY KEY (id),
  CONSTRAINT fk_interaction_contact
    FOREIGN KEY (contact_id) REFERENCES Contacts(id)
    ON DELETE CASCADE ON UPDATE CASCADE
);

-- ─────────────────────────────────────────
-- Tasks
-- ─────────────────────────────────────────
CREATE TABLE Tasks (
  id          INT           NOT NULL AUTO_INCREMENT,
  title       VARCHAR(255)  NOT NULL,
  due_date    DATETIME,
  status      ENUM('pending','completed') NOT NULL DEFAULT 'pending',
  contact_id  INT,
  assigned_to INT,
  PRIMARY KEY (id),
  CONSTRAINT fk_task_contact
    FOREIGN KEY (contact_id) REFERENCES Contacts(id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_task_user
    FOREIGN KEY (assigned_to) REFERENCES Users(id)
    ON DELETE SET NULL ON UPDATE CASCADE
);

-- ─────────────────────────────────────────
-- Indexes for common query patterns
-- ─────────────────────────────────────────
CREATE INDEX idx_contacts_company   ON Contacts(company_id);
CREATE INDEX idx_contacts_email     ON Contacts(email);
CREATE INDEX idx_deals_contact      ON Deals(contact_id);
CREATE INDEX idx_deals_stage        ON Deals(stage);
CREATE INDEX idx_interactions_contact ON Interactions(contact_id);
CREATE INDEX idx_tasks_contact      ON Tasks(contact_id);
CREATE INDEX idx_tasks_assigned     ON Tasks(assigned_to);
CREATE INDEX idx_tasks_status       ON Tasks(status);
