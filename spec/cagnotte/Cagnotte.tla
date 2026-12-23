---------------------------- MODULE Cagnotte ----------------------------
(***************************************************************************)
(* La cagnotte d'un enfant, semaine après semaine.                          *)
(* - chaque semaine commence avec Max points ;                              *)
(* - un parent retire un point (règle non respectée) ou en rend un (bonne   *)
(*   action), sans jamais passer sous 0 ni au-dessus de Max ;               *)
(* - le vendredi, la clôture verse les points de la semaine dans la         *)
(*   cagnotte ; le cron peut se déclencher plusieurs fois (ou deux workers  *)
(*   en même temps) : la semaine n'est créditée qu'une seule fois ;         *)
(* - après la clôture, les points de la semaine sont gelés ;                *)
(* - un parent peut rouvrir la dernière clôture : la cagnotte rend les       *)
(*   points versés, sauf si l'enfant les a déjà dépensés ;                   *)
(* - l'enfant achète une récompense seulement s'il a assez dans la cagnotte.*)
(* TLC explore tous les entrelacements et prouve les invariants du .cfg.    *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS Max,     \* points distribués chaque semaine (50 dans l'app)
          Weeks,   \* nombre de semaines explorées
          Prices   \* prix des récompenses, en points

VARIABLES week,     \* semaine en cours
          points,   \* points de la semaine en cours
          settled,  \* dernière semaine clôturée
          wallet,   \* solde de la cagnotte
          credited, \* total versé par les clôtures
          spent     \* total dépensé en récompenses

vars == <<week, points, settled, wallet, credited, spent>>

Init == /\ week = 1
        /\ points = Max
        /\ settled = 0
        /\ wallet = 0
        /\ credited = 0
        /\ spent = 0

Open == settled < week

Penalty == /\ Open
           /\ points > 0
           /\ points' = points - 1
           /\ UNCHANGED <<week, settled, wallet, credited, spent>>

Bonus == /\ Open
         /\ points < Max
         /\ points' = points + 1
         /\ UNCHANGED <<week, settled, wallet, credited, spent>>

\* Clôture du vendredi : idempotente, une seconde exécution ne change rien.
Settle == IF Open
          THEN /\ settled' = week
               /\ wallet' = wallet + points
               /\ credited' = credited + points
               /\ UNCHANGED <<week, points, spent>>
          ELSE UNCHANGED vars

\* « Rouvrir la journée » : la dernière clôture est annulée, la période reprend avec ses points.
Reopen == /\ ~Open
          /\ wallet >= points
          /\ settled' = week - 1
          /\ wallet' = wallet - points
          /\ credited' = credited - points
          /\ UNCHANGED <<week, points, spent>>

NewWeek == /\ ~Open
           /\ week < Weeks
           /\ week' = week + 1
           /\ points' = Max
           /\ UNCHANGED <<settled, wallet, credited, spent>>

Buy(p) == /\ wallet >= p
          /\ wallet' = wallet - p
          /\ spent' = spent + p
          /\ UNCHANGED <<week, points, settled, credited>>

Next == Penalty \/ Bonus \/ Settle \/ Reopen \/ NewWeek \/ \E p \in Prices : Buy(p)

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
TypeOK == /\ week \in 1..Weeks
          /\ points \in 0..Max
          /\ settled \in 0..Weeks
          /\ wallet \in Nat
          /\ credited \in Nat
          /\ spent \in Nat

\* La cagnotte n'est jamais négative.
WalletNeverNegative == wallet >= 0

\* Chaque semaine est clôturée au plus une fois, et dans l'ordre.
SettledAtMostOnce == settled \in {week - 1, week}

\* Ce qui est dans la cagnotte = ce qui a été versé - ce qui a été dépensé.
Conservation == wallet = credited - spent

\* Jamais plus de Max points gagnés par semaine clôturée.
WeeklyCap == credited <= Max * settled
=============================================================================
