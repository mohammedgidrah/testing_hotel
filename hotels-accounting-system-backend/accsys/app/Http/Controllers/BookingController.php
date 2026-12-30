<?php
namespace App\Http\Controllers;

use App\Models\Booking;
use App\Models\Room;
use App\Models\Service;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class BookingController extends Controller
{
    public function __construct()
    {
        $this->middleware('auth:api'); // Ensure authentication middleware is used
    }

    public function index()
    {
        $bookings = Booking::with('guest', 'room', 'services')->get();
        return response()->json($bookings);
    }

// app/Http/Controllers/BookingController.php
    public function store(Request $request)
    {
        // Validate the request data
        $request->validate([
            'guest_id'       => 'required|exists:guests,id',
            'room_id'        => 'required|exists:rooms,id',
            'check_in_date'  => 'required|date',
            'check_out_date' => 'required|date|after:check_in_date',
            'email'          => 'nullable|email',
            'phone_number'   => 'nullable|string',
            'payment_status' => 'required|in:Pending,paid',
            'total_amount'   => 'required|numeric',
            'services'       => 'nullable|array',     // Array of service IDs
            'services.*'     => 'exists:services,id', // Validate each service ID
        ]);

        // Start a database transaction
        DB::beginTransaction();

        try {
            // Create the booking
            $booking = Booking::create([
                'guest_id'       => $request->guest_id,
                'room_id'        => $request->room_id,
                'check_in_date'  => $request->check_in_date,
                'check_out_date' => $request->check_out_date,
                'email'          => $request->email,
                'phone_number'   => $request->phone_number,
                'payment_status' => $request->payment_status,
                'total_amount'   => $request->total_amount,
            ]);

            // Attach selected services to the booking with their prices
            if ($request->has('services') && ! empty($request->services)) {
                $servicesWithPrices = [];
                foreach ($request->services as $serviceId) {
                    // Fetch the service to get its price
                    $service                        = Service::findOrFail($serviceId);
                    $servicesWithPrices[$serviceId] = ['price' => $service->price];
                }

                // Attach services with their prices to the booking
                $booking->services()->attach($servicesWithPrices);
            }

            // Commit the transaction
            DB::commit();

            return response()->json([
                'message' => 'Booking created successfully',
                'booking' => $booking,
            ], 201);
        } catch (\Exception $e) {
            // Rollback the transaction on error
            DB::rollBack();
            return response()->json([
                'message' => 'Failed to create booking',
                'error'   => $e->getMessage(),
            ], 500);
        }
    }

    public function show($roomId)
    {
        // Fetch bookings along with the related payment information
        $bookings = Booking::where('room_id', $roomId)
            ->with('payment')  // Eager load the related payment details
            ->get(['check_in_date', 'check_out_date']);  // Adjust columns if needed
    
        // Format the response to include the payment method
        $bookingsData = $bookings->map(function ($booking) {
            return [
                'check_in_date' => $booking->check_in_date,
                'check_out_date' => $booking->check_out_date,
                'payment_method' => $booking->payment ? $booking->payment->payment_method : null,  // Add payment method from the payment table
            ];
        });
    
        return response()->json([
            'bookings' => $bookingsData,
        ]);
    }
    
    public function update(Request $request, $id)
    {
        $booking = Booking::findOrFail($id);

        // validate() stops here with a 422 response if something is wrong
        $data = $request->validate([
            'guest_id'       => 'sometimes|exists:guests,id',
            'room_id'        => 'required|exists:rooms,id',
            'check_in_date'  => 'required|date',
            'check_out_date' => 'required|date|after:check_in_date',
            'payment_status' => 'required|in:Pending,pending,paid',
            'services'       => 'sometimes|array',
            'services.*'     => 'exists:services,id',
        ]);

        // Store the same spelling that store() uses
        if ($data['payment_status'] === 'pending') {
            $data['payment_status'] = 'Pending';
        }

        DB::transaction(function () use ($request, $booking, $data) {
            // Prices already saved on this booking stay as they were
            $oldPrices = DB::table('booking_service')
                ->where('booking_id', $booking->id)
                ->pluck('price', 'service_id');

            if ($request->has('services')) {
                $servicesWithPrices = [];
                foreach ($data['services'] ?? [] as $serviceId) {
                    $price = $oldPrices[$serviceId] ?? Service::findOrFail($serviceId)->price;
                    $servicesWithPrices[$serviceId] = ['price' => $price];
                }
                // sync() adds the new services and removes the unticked ones
                $booking->services()->sync($servicesWithPrices);
            }

            // Work out the total here: (room + services) x nights + 10% tax
            $nights = (strtotime(substr($data['check_out_date'], 0, 10) . ' UTC')
                - strtotime(substr($data['check_in_date'], 0, 10) . ' UTC')) / 86400;
            $nightly = Room::findOrFail($data['room_id'])->price_per_night
                + DB::table('booking_service')->where('booking_id', $booking->id)->sum('price');

            unset($data['services']);
            $data['total_amount'] = round($nights * $nightly * 1.1, 2);
            $booking->update($data);
        });

        return response()->json($booking->fresh(['guest', 'room', 'services']));
    }

    public function destroy($id)
    {
        $booking = Booking::findOrFail($id);
        $room    = Room::findOrFail($booking->room_id);
        $room->update(['status' => 'available']);
        $booking->delete();

        return response()->json(['message' => 'Booking deleted successfully']);
    }
    public function getBookingsToday()
    {

        $today    = date('Y-m-d');
        $bookings = Booking::whereDate('check_in_date', $today)->get();

        if ($bookings->isEmpty()) {

            return response()->json([
                'message' => 'No bookings found for today',
                'data'    => [$today],
            ], 200);
        }
        return response()->json($bookings);
    }
    // app/Http/Controllers/BookingController.php
    public function getServices($id)
    {
        $booking  = Booking::findOrFail($id);
        $services = $booking->services;
        return response()->json($services);
    }
}