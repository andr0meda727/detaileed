import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Save } from 'lucide-react';
import { Button, Modal, useToast } from '@detaileed/ui';
import type { VehicleSize } from '@detaileed/api-client';
import { formatPln } from '@detaileed/domain/money';
import { ClientVehiclePicker, type ClientVehicleMatch } from '@/features/clients';
import { useServices } from '@/features/services';
import { estimatePrice } from '@/features/bookings/model/estimatePrice';
import { bookingFormSchema, type BookingFormValues } from '@/features/bookings/model/schemas';
import { useCreateBooking } from '@/features/bookings/api/bookings';
import { buildBookingCreateDto } from '@/features/bookings/model/buildBookingCreateDto';
import { BookingServicesSection } from '@/features/bookings/components/form/BookingServicesSection';
import { BookingScheduleSection } from '@/features/bookings/components/form/BookingScheduleSection';
import { FreeSlotsSection } from '@/features/bookings/components/form/FreeSlotsSection';
import { bookingSaveErrorMessage } from '@/features/bookings/model/errors';
import { dayInZone, timeInZone, todayInZone, zonedToUtc } from '@detaileed/domain/studioTime';
import { useStudioTimeZone } from '@/features/studios';

interface CreateBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

/** New booking form. It remounts whenever it opens or closes, so every opening starts with an empty form. */
export function CreateBookingModal(props: CreateBookingModalProps) {
  return <CreateBookingForm key={props.isOpen ? 'open' : 'closed'} {...props} />;
}

function CreateBookingForm({ isOpen, onClose, onSuccess }: CreateBookingModalProps) {
  const { addToast } = useToast();
  const createBooking = useCreateBooking();
  const timeZone = useStudioTimeZone();
  const [selectedVehicle, setSelectedVehicle] = useState<ClientVehicleMatch | null>(null);
  const { data: services = [] } = useServices();

  const {
    control,
    handleSubmit,
    setValue,
    getFieldState,
    formState: { errors, isSubmitting },
  } = useForm<BookingFormValues>({
    resolver: zodResolver(bookingFormSchema),
    defaultValues: {
      clientId: '',
      vehicleId: '',
      scheduledAt: `${todayInZone(timeZone)}T08:00`,
      serviceIds: [],
      priceInput: '0,00',
      notes: '',
      bayId: null,
    },
  });

  const [serviceIds, scheduledAt, bayId] = useWatch({ control, name: ['serviceIds', 'scheduledAt', 'bayId'] });
  const [date, time] = scheduledAt.split('T');
  const size: VehicleSize = selectedVehicle?.vehicle.size ?? 'Medium';
  const estimate = estimatePrice(services, serviceIds, size);

  // Fills the price from the price list until someone types their own (then the field is dirty and stays).
  const suggestPrice = (ids: string[], forSize: VehicleSize) => {
    if (getFieldState('priceInput').isDirty) return;
    setValue('priceInput', formatPln(estimatePrice(services, ids, forSize).total), { shouldValidate: true });
  };

  const changeServices = (ids: string[]) => {
    setValue('serviceIds', ids, { shouldValidate: true });
    suggestPrice(ids, size);
  };
  const pickedStart = date && time ? zonedToUtc(date, time, timeZone) : null;

  const pickSlot = (slot: { start: string; bayId: string }) => {
    setValue('scheduledAt', `${dayInZone(slot.start, timeZone)}T${timeInZone(slot.start, timeZone)}`, {
      shouldValidate: true,
    });
    setValue('bayId', slot.bayId);
  };

  const handlePickVehicle = (match: ClientVehicleMatch) => {
    setSelectedVehicle(match);
    setValue('clientId', match.client.id, { shouldValidate: true });
    setValue('vehicleId', match.vehicle.id, { shouldValidate: true });
    suggestPrice(serviceIds, match.vehicle.size);
  };

  const onSubmit = async (data: BookingFormValues) => {
    try {
      const [date, time] = data.scheduledAt.split('T');
      const dto = buildBookingCreateDto({
        vehicleId: data.vehicleId,
        clientId: data.clientId,
        date,
        time,
        timeZone,
        serviceIds: data.serviceIds,
        priceInput: data.priceInput,
        bayId: data.bayId ?? null,
      });
      if (data.notes) dto.notes = data.notes;

      await createBooking.mutateAsync(dto);
      addToast('Rezerwacja została pomyślnie utworzona.', 'success');
      onClose();
      onSuccess?.();
    } catch (err) {
      addToast(bookingSaveErrorMessage(err, 'Wystąpił błąd podczas tworzenia rezerwacji.'), 'error');
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Nowa rezerwacja">
      <form className="space-y-4" onSubmit={handleSubmit(onSubmit)}>
        <ClientVehiclePicker value={selectedVehicle} onChange={handlePickVehicle} error={errors.vehicleId?.message} />

        <BookingServicesSection value={serviceIds} onChange={changeServices} error={errors.serviceIds?.message} />

        <BookingScheduleSection
          control={control}
          errors={errors}
          priceHint={
            estimate.unpriced > 0
              ? `Bez ceny w cenniku dla tego auta: ${estimate.unpriced} z wybranych usług`
              : undefined
          }
        />

        <FreeSlotsSection
          date={date}
          serviceIds={serviceIds}
          size={size}
          timeZone={timeZone}
          pickedStart={pickedStart}
          bayId={bayId ?? null}
          onPickSlot={pickSlot}
          onBayChange={(id) => setValue('bayId', id)}
        />

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            Anuluj
          </Button>
          <Button type="submit" loading={isSubmitting} icon={Save}>
            Zapisz rezerwację
          </Button>
        </div>
      </form>
    </Modal>
  );
}
