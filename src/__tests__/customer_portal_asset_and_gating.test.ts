import { describe, it, expect } from 'vitest';
import {
  VEHICLE_ASSET_CATALOGUE,
  resolveVehicleAsset,
  VehicleAssetRecord
} from '../config/vehicleAssetCatalogue';
import { findDemoProfileByToken, DEMO_PORTAL_CUSTOMERS } from '../config/demoPortalCustomers';
import { PortalService } from '../services/portalService';

describe('Customer Live Portal Quality Hardening & Asset Gating Suite', () => {
  // Helper implementing the exact has3D view-mode gating engine
  function computeHas3D(asset: VehicleAssetRecord): boolean {
    return (
      (asset.assetClassification === 'A_MANUFACTURER_SPECIFIC_3D' ||
        asset.assetClassification === 'B_REALISTIC_GENERIC_3D') &&
      Boolean(asset.glbAssetUrl && asset.glbAssetUrl.trim().length > 0) &&
      asset.assetStatus !== 'UNSUPPORTED_PENDING_CAD'
    );
  }

  describe('1. Asset Tier Resolution & has3D Gating Invariants (GAP-CP-01)', () => {
    it('Toyota Fortuner must resolve to Tier C Certified 2D Schematic with has3D = false', () => {
      const { asset } = resolveVehicleAsset('CAR', 'Toyota', 'Fortuner');
      expect(asset).toBeDefined();
      expect(asset.id).toBe('car-toyota-fortuner');
      expect(asset.assetClassification).toBe('C_2D_SCHEMATIC');
      expect(asset.assetStatus).toBe('UNSUPPORTED_PENDING_CAD');
      expect(asset.glbAssetUrl).toBe('');
      expect(computeHas3D(asset)).toBe(false);
    });

    it('Hyundai Creta must resolve to Tier C Certified 2D Schematic with has3D = false', () => {
      const { asset } = resolveVehicleAsset('CAR', 'Hyundai', 'Creta');
      expect(asset).toBeDefined();
      expect(asset.assetClassification).toBe('C_2D_SCHEMATIC');
      expect(asset.assetStatus).toBe('UNSUPPORTED_PENDING_CAD');
      expect(asset.glbAssetUrl).toBe('');
      expect(computeHas3D(asset)).toBe(false);
    });

    it('BMW 3 Series must retain valid 3D asset with has3D = true', () => {
      const { asset } = resolveVehicleAsset('CAR', 'BMW', '3 Series');
      expect(asset).toBeDefined();
      expect(asset.id).toBe('car-bmw-3-series');
      expect(asset.assetClassification).toBe('B_REALISTIC_GENERIC_3D');
      expect(asset.glbAssetUrl).toBe('/models/car_sedan.glb');
      expect(computeHas3D(asset)).toBe(true);
    });

    it('Porsche 911 must retain valid 3D coupe asset with has3D = true', () => {
      const { asset } = resolveVehicleAsset('CAR', 'Porsche', '911');
      expect(asset).toBeDefined();
      expect(asset.assetClassification).toBe('B_REALISTIC_GENERIC_3D');
      expect(asset.glbAssetUrl).toBe('/models/car_coupe.glb');
      expect(computeHas3D(asset)).toBe(true);
    });

    it('Motorcycles (Kawasaki Ninja, Continental GT) must retain valid 3D assets', () => {
      const ninja = resolveVehicleAsset('BIKE', 'Kawasaki', 'Ninja 650').asset;
      const re = resolveVehicleAsset('BIKE', 'Royal Enfield', 'Continental GT 650').asset;
      expect(computeHas3D(ninja)).toBe(true);
      expect(computeHas3D(re)).toBe(true);
      expect(ninja.glbAssetUrl).toBe('/models/bike_supersport.glb');
      expect(re.glbAssetUrl).toBe('/models/bike_classic.glb');
    });

    it('Uncatalogued vehicles (e.g. Kia Seltos) must resolve to Tier D Asset Ingestion Pending with has3D = false', () => {
      const { asset, isExactMatch } = resolveVehicleAsset('CAR', 'Kia', 'Seltos');
      expect(isExactMatch).toBe(false);
      expect(asset.assetClassification).toBe('D_ASSET_UNAVAILABLE');
      expect(asset.assetStatus).toBe('UNSUPPORTED_PENDING_CAD');
      expect(asset.glbAssetUrl).toBe('');
      expect(computeHas3D(asset)).toBe(false);
      expect(asset.manufacturer).toBe('Kia');
      expect(asset.model).toBe('Seltos');
    });
  });

  describe('2. Photographic Evidence Isolation & 4-State Machine', () => {
    it('Fortuner Front Bonnet must trigger State B (Before only, after pending)', () => {
      const fortuner = findDemoProfileByToken('demo-vikram-fortuner');
      expect(fortuner).toBeDefined();
      const hoodPanel = fortuner!.panels.find(p => p.panelCode === 'HOOD');
      expect(hoodPanel).toBeDefined();
      expect(hoodPanel!.beforePhotoUrl).toBe('/images/evidence/fortuner_hood_before.svg');
      expect(hoodPanel!.afterPhotoUrl).toBeNull();

      // State B determination
      const hasBefore = Boolean(hoodPanel!.beforePhotoUrl);
      const hasAfter = Boolean(hoodPanel!.afterPhotoUrl);
      const state = hasBefore && hasAfter ? 'A' : hasBefore && !hasAfter ? 'B' : !hasBefore && hasAfter ? 'C' : 'D';
      expect(state).toBe('B');

      // Zero cross-vehicle contamination
      expect(hoodPanel!.beforePhotoUrl).not.toContain('porsche');
      expect(hoodPanel!.beforePhotoUrl).not.toContain('bmw');
    });

    it('BMW Front Bonnet must trigger State A (Both before and after present)', () => {
      const bmw = findDemoProfileByToken('demo-arjun-bmw');
      expect(bmw).toBeDefined();
      const hoodPanel = bmw!.panels.find(p => p.panelCode === 'HOOD');
      expect(hoodPanel).toBeDefined();
      expect(hoodPanel!.beforePhotoUrl).toBe('/images/evidence/hood_before.svg');
      expect(hoodPanel!.afterPhotoUrl).toBe('/images/evidence/hood_after.svg');

      const hasBefore = Boolean(hoodPanel!.beforePhotoUrl);
      const hasAfter = Boolean(hoodPanel!.afterPhotoUrl);
      const state = hasBefore && hasAfter ? 'A' : hasBefore && !hasAfter ? 'B' : !hasBefore && hasAfter ? 'C' : 'D';
      expect(state).toBe('A');
    });
  });

  describe('3. Telemetry Synchronization & Identity Integrity', () => {
    it('Fortuner token resolves to Vikram Reddy, TS-09-**-1122 and JC-26-8804', () => {
      const profile = findDemoProfileByToken('demo-vikram-fortuner');
      expect(profile).toBeDefined();
      expect(profile!.customerName).toBe('Vikram Reddy');
      expect(profile!.registrationMasked).toBe('TS-09-**-1122');
      expect(profile!.jobCardNumber).toBe('JC-26-8804');
      expect(profile!.workshopStage).toBe('PREPARATION');
      expect(profile!.progressPercent).toBe(40);
    });

    it('BMW token resolves to Arjun Mehta, KA-01-**-4050 and JC-26-8801', () => {
      const profile = findDemoProfileByToken('demo-arjun-bmw');
      expect(profile).toBeDefined();
      expect(profile!.customerName).toBe('Arjun Mehta');
      expect(profile!.registrationMasked).toBe('KA-01-**-4050');
      expect(profile!.jobCardNumber).toBe('JC-26-8801');
      expect(profile!.workshopStage).toBe('IN_PROGRESS');
      expect(profile!.progressPercent).toBe(55);
    });
  });

  describe('4. Unified Backend API Resolution (GAP-CP-03)', () => {
    it('PortalService.getPortalData returns authoritative Fortuner payload', async () => {
      const data = await PortalService.getPortalData('demo-vikram-fortuner');
      expect(data).toBeDefined();
      expect(data.customer.name).toBe('Vikram Reddy');
      expect(data.vehicle.brand).toBe('Toyota');
      expect(data.vehicle.model).toBe('Fortuner');
      expect(data.jobCard.jobCardNumber).toBe('JC-26-8804');
      expect(data.portal3d.mode).toBe('2D_SCHEMATIC');
      expect(data.portal3d.isSupportedModel).toBe(false);
    });

    it('PortalService.getPortalData returns authoritative BMW payload', async () => {
      const data = await PortalService.getPortalData('demo-arjun-bmw');
      expect(data).toBeDefined();
      expect(data.customer.name).toBe('Arjun Mehta');
      expect(data.vehicle.brand).toBe('BMW');
      expect(data.vehicle.model).toBe('3 Series');
      expect(data.jobCard.jobCardNumber).toBe('JC-26-8801');
      expect(data.portal3d.mode).toBe('INTERACTIVE_3D');
      expect(data.portal3d.isSupportedModel).toBe(true);
    });

    it('PortalService.getPortalData rejects invalid non-demo tokens', async () => {
      await expect(PortalService.getPortalData('invalid-tracking-token-xyz')).rejects.toThrow();
    });
  });
});
