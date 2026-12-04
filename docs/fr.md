# Lynk & Co

Lynk & Co 01 pour Gladys Assistant : batterie, charge, portes, verrouillage, kilométrage et pression des pneus de votre voiture, via le cloud Lynk & Co.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis la boutique des intégrations externes.
2. Cherchez **Lynk & Co** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** et saisissez l'**e-mail** et le **mot de passe** de votre compte Lynk & Co. L'**intervalle de rafraîchissement** (300 s par défaut, une minute minimum) fixe la fréquence de lecture de la voiture. **Tester la connexion** vérifie l'identification. Le mot de passe est conservé par Gladys et envoyé uniquement au cloud Lynk & Co.

## Utilisation

Ouvrez l'onglet **Découverte** et ajoutez votre véhicule. Il expose le niveau de batterie et l'autonomie électrique, l'état de charge et de branchement, le kilométrage, l'état des portes et des vitres, les quatre pressions de pneus, et un verrou à basculer pour verrouiller ou déverrouiller la voiture. Le service passe uniquement par le cloud : la voiture est lue via les serveurs Lynk & Co, les valeurs peuvent donc avoir quelques minutes de retard.

## Scènes et tableaux de bord

**Déclencheurs** : _Charge modifiée_ (démarrée ou arrêtée, avec le niveau de batterie), _Verrouillage modifié_ (verrouillé ou déverrouillé), _Porte ou vitre modifiée_ (ouverte ou fermée). Ils se déclenchent quand une lecture détecte un changement.

**Actions** : _Actualiser le véhicule_ (sorties : niveau de batterie, verrouillé) et _Verrouiller ou déverrouiller le véhicule_ (sortie : verrouillé).

**Widget** : _État du véhicule_ affiche en direct la batterie et l'autonomie, le verrouillage, la charge et les ouvrants, avec les boutons Actualiser et Verrouiller/Déverrouiller. Choisissez le véhicule dans les réglages du widget, ou laissez vide pour le premier.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-lynk-co/issues).
