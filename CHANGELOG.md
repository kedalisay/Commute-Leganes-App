# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## History

- [[0.2.2]-beta.1](#022-beta1)
- [[0.2.1]-beta.1](#021-beta1)
- [[0.2.0]-beta.1](#020-beta1)
- [[0.1.1]-beta.1](#011-beta1)
- [[0.1.0]-beta.1](#010-beta1)
- [[0.1.0]-alpha.1](#010-alpha1)

## Unreleased

None.

## Released

### [0.2.2]-beta.1

#### Fixed

- Worker file import issue

### [0.2.1]-beta.1

#### Added

- Event and web performance analytics tracking
- Caching for JSON and OpenFreeMap styles, enabling complete offline use
- Interactive PWA installation via first open and Settings

#### Fixed

- Error handling when initializing map, service workers, and settings default
- Error handling when fetching via AJAX

#### Refactored

- Imports for preact and htm to use their NodeJS equivalent

### [0.2.0]-beta.1

#### Added

- Desktop responsiveness
- Route search history
- Route filtering
- Walking route

#### Refactored

- Route calculation and sorting

#### Fixed

- Draggable Drawer for mobile devices
- Font sizes for mobile and desktop devices
- Styling inconsistencies on hover and focused states
- Data preservation issues when switching themes and drawer states



### [0.1.1]-beta.1

#### Refactored

- Build for both production and development environments

#### Fixed

- Overflow scrolling on mobile
- Width overflowing viewport on mobile
- Choose on map location icon not centered

### [0.1.0]-beta.1

#### Added

- Routing between two points within Leganes with consideration of commute routes 
- Additional tricycle commute routes 
- Settings view functionality
  - Dark mode
  - Minimal Hiligaynon and Filipino translations
- Settings subviews
  - Terms of Service
  - Privacy Policy
  - Report Issue
  - Give Feedback
  - Contact Us

### [0.1.0]-alpha.1 

#### Added

- This CHANGELOG file
- A base README file about the project
- A base CONTRIBUTING file, restricting PRs to collaborators only
- Ability to view commute routes within Leganes
- Ability to search for specific locations by name when choosing a start and end point
- Ability to choose a start and end point via the map
- A non-functional Settings view


