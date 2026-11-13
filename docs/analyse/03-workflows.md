# Workflows

## Circuit paramétrable (ADM-10)

Étapes, acteur par rôle, délai cible. Actions : valider, rejeter avec motif obligatoire, retourner pour complément, réaffecter. Chaque action est historisée (qui, quoi, quand). Un circuit n'est pas un simple changement de statut.

Le POC installe un circuit de courrier sortant : assistant (préparation), sous-directeur (visa), directeur (signature interne). La signature par certificat agréé (COU-10) n'est pas branchée.

## Cycle de vie des projets (PRJ-02)

Statuts du CDC : en maturation, signé, en vigueur, en exécution, suspendu, prorogé, en clôture, clôturé.

Le CDC ne décrit pas le graphe complet. Le POC propose, et le consigne comme décision technique :

- en maturation → signé → en vigueur → en exécution
- en exécution → suspendu, prorogé ou en clôture
- suspendu → en exécution
- prorogé → en exécution ou en clôture
- en clôture → clôturé seulement si les volets opérationnel, financier et administratif sont validés et si le rapport d'achèvement est dans la GED

La validation d'une fiche est réservée aux rôles qui ont V sur les projets : Directeur et Sous-directeur / Chef de service. Une fiche validée ne se modifie qu'après réouverture motivée par l'un de ces rôles. L'administrateur n'a pas ce droit.

## Règles financières

Un décaissement référence une convention. Le cumul des décaissements dans la devise d'origine ne dépasse pas le montant courant de la convention. Un avenant enregistré modifie ce plafond. Le montant d'origine, le taux, la date du taux et la contre-valeur FCFA sont conservés.

## Alertes écrites

- conditions préalables échues
- délai de mise en vigueur non tenu
- au moins six mois avant la date limite de décaissement
- liste de clôture ouverte douze mois avant l'échéance de la convention
- risque de suspension si le taux de décaissement cumulé est sous le seuil paramétré ou si une recommandation échue existe (le module recommandations est Planifié : seul le seuil de décaissement est actif)

## Courrier

Numéro chronologique unique. Imputation avec délai. Réaffectation conservée dans l'historique. Accusé de réception généré à l'enregistrement d'un courrier entrant.
